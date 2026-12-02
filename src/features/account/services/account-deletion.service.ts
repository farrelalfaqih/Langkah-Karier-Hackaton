import crypto from 'node:crypto'
import { rmdir } from 'node:fs/promises'
import path from 'node:path'

import { and, eq, inArray, isNotNull, isNull, ne, sql } from 'drizzle-orm'
import { NextResponse } from 'next/server'

import type { db as appDb } from '@/db'
import { analyses } from '@/db/schema/analyses'
import {
  accountDeletionRequests,
  emailChangeRequests,
  emailVerificationTokens,
  passwordResetTokens,
  sessions,
  users,
} from '@/db/schema/auth'
import { jobApplications } from '@/db/schema/job-applications'
import { savedJobs } from '@/db/schema/jobs'
import { learningEnrollments } from '@/db/schema/learning'
import { resumeDocuments, resumes, resumeVersions } from '@/db/schema/resumes'
import { todoCompletionDays, todos, userActivityDays } from '@/db/schema/todos'
import { campaignRewardClaims, resumeAiGenerations } from '@/db/schema/wallet'
import { ANALYSIS_ANONYMIZED_FIELDS } from '@/features/analysis/lib/analysis-anonymize'
import { CV_STORAGE_ROOT, isSafeCvPath } from '@/features/analysis/lib/cv-storage'
import type { RateLimitDecision } from '@/features/auth/security/rate-limit'
import { invalidateFocusSyncCache } from '@/features/todos/services/todo.service'
import { SESSION_COOKIE_NAME } from '@/lib/auth/session'
import { removeFileSafe } from '@/lib/file-cleanup'

export type AccountDeletionDbClient = typeof appDb
type AccountDeletionTx = Parameters<Parameters<AccountDeletionDbClient['transaction']>[0]>[0]

export const ACCOUNT_DELETION_TTL_SECONDS = 30 * 60
export const ACCOUNT_DELETION_RATE_LIMIT_MAX = 3
export const ACCOUNT_DELETION_RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000

const DEFAULT_STORAGE_ROOT =
  process.env.STORAGE_ROOT?.trim() || '/var/lib/langkahkarier/storage'

export const ACCOUNT_STORAGE_ROOTS = {
  cv: CV_STORAGE_ROOT,
  shareProofs: path.join(DEFAULT_STORAGE_ROOT, 'share-proofs'),
  campaignProofs: path.join(DEFAULT_STORAGE_ROOT, 'campaign-proofs'),
  resumeDocuments: path.join(DEFAULT_STORAGE_ROOT, 'resume-documents'),
} as const

export interface AccountDeletionStorageRoots {
  cv: string
  shareProofs: string
  campaignProofs: string
  resumeDocuments: string
}

export interface AccountDeletionSummary {
  analyses: number
  resumes: number
  applications: number
  files: {
    removed: number
    missing: number
    errors: number
  }
}

export interface AccountDeletionDeps {
  preserveDeletionRequestId?: string
  storageRoots?: Partial<AccountDeletionStorageRoots>
  removeFile?: typeof removeFileSafe
  removeEmptyDir?: (dirPath: string) => Promise<void>
  invalidateFocusCache?: (userId: string) => void
}

interface CollectedFileTarget {
  filePath: string
  root: string
  isCvFile?: boolean
}

export class AccountDeletionError extends Error {
  constructor(
    message: string,
    public readonly status = 400,
  ) {
    super(message)
    this.name = 'AccountDeletionError'
  }
}

export function generateAccountDeletionToken(): string {
  return crypto.randomBytes(32).toString('base64url')
}

export function hashAccountDeletionToken(token: string): string {
  return crypto.createHash('sha256').update(token, 'utf8').digest('hex')
}

export function formatDeletedAccountEmail(userId: string): string {
  return `deleted+${userId}@deleted.invalid`
}

export function isSafeStoragePath(filePath: string, storageRoot: string): boolean {
  return isSafeCvPath(filePath, storageRoot)
}

async function resolveDb(client?: AccountDeletionDbClient): Promise<AccountDeletionDbClient> {
  if (client) return client
  const mod = await import('@/db')
  return mod.db
}

function resolveStorageRoots(
  overrides?: Partial<AccountDeletionStorageRoots>,
): AccountDeletionStorageRoots {
  return {
    cv: overrides?.cv ?? ACCOUNT_STORAGE_ROOTS.cv,
    shareProofs: overrides?.shareProofs ?? ACCOUNT_STORAGE_ROOTS.shareProofs,
    campaignProofs: overrides?.campaignProofs ?? ACCOUNT_STORAGE_ROOTS.campaignProofs,
    resumeDocuments: overrides?.resumeDocuments ?? ACCOUNT_STORAGE_ROOTS.resumeDocuments,
  }
}

async function deleteUserAccountTx(
  tx: AccountDeletionTx,
  userId: string,
  now: Date,
  roots: AccountDeletionStorageRoots,
  preserveDeletionRequestId?: string,
): Promise<{
  analysesCount: number
  resumesCount: number
  applicationsCount: number
  filesToRemove: CollectedFileTarget[]
}> {
  await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${userId}))`)

  const [user] = await tx
    .select({
      id: users.id,
      deletedAt: users.deletedAt,
    })
    .from(users)
    .where(eq(users.id, userId))
    .for('update')
    .limit(1)

  if (!user || user.deletedAt) {
    throw new AccountDeletionError('Akun tidak ditemukan atau sudah dihapus.', 404)
  }

  const [runningAnalysis] = await tx
    .select({ id: analyses.id })
    .from(analyses)
    .where(
      and(
        eq(analyses.userId, userId),
        inArray(analyses.status, ['queued', 'processing']),
        isNull(analyses.deletedAt),
      ),
    )
    .limit(1)

  if (runningAnalysis) {
    throw new AccountDeletionError('Tunggu analisis yang sedang berjalan selesai.', 409)
  }

  // 1. Kumpulkan seluruh path file fisik sebelum baris dihapus/di-null-kan.
  const [userAnalysisFiles, resumeDocFiles, campaignProofFiles] = await Promise.all([
    tx
      .select({
        cvStoragePath: analyses.cvStoragePath,
        shareProofPath: analyses.shareProofPath,
      })
      .from(analyses)
      .where(eq(analyses.userId, userId)),
    tx
      .select({ storagePath: resumeDocuments.storagePath })
      .from(resumeDocuments)
      .innerJoin(resumeVersions, eq(resumeDocuments.resumeVersionId, resumeVersions.id))
      .innerJoin(resumes, eq(resumeVersions.resumeId, resumes.id))
      .where(eq(resumes.userId, userId)),
    tx
      .select({ proofPath: campaignRewardClaims.proofPath })
      .from(campaignRewardClaims)
      .where(
        and(
          eq(campaignRewardClaims.userId, userId),
          isNotNull(campaignRewardClaims.proofPath),
        ),
      ),
  ])

  const filesToRemove: CollectedFileTarget[] = []
  const seenPaths = new Set<string>()
  const pushTarget = (filePath: string | null | undefined, root: string, isCvFile = false) => {
    if (!filePath) return
    const dedupeKey = `${path.resolve(root)}::${path.resolve(filePath)}`
    if (seenPaths.has(dedupeKey)) return
    seenPaths.add(dedupeKey)
    filesToRemove.push({ filePath, root, isCvFile })
  }

  for (const row of userAnalysisFiles) {
    pushTarget(row.cvStoragePath, roots.cv, true)
    pushTarget(row.shareProofPath, roots.shareProofs, false)
  }
  for (const row of resumeDocFiles) {
    pushTarget(row.storagePath, roots.resumeDocuments, false)
  }
  for (const row of campaignProofFiles) {
    pushTarget(row.proofPath, roots.campaignProofs, false)
  }

  // 2. Analisis: anonimisasi-in-place memakai konstanta bersama + deleted_at = now.
  const anonymizedAnalyses = await tx
    .update(analyses)
    .set({
      ...ANALYSIS_ANONYMIZED_FIELDS,
      deletedAt: now,
      updatedAt: now,
    })
    .where(and(eq(analyses.userId, userId), isNull(analyses.deletedAt)))
    .returning({ id: analyses.id })

  // 3. Kosongkan bukti kampanye & muatan pribadi AI Builder sambil mempertahankan
  // baris ledger untuk audit/pembayaran.
  await tx
    .update(campaignRewardClaims)
    .set({
      proofPath: null,
      updatedAt: now,
    })
    .where(eq(campaignRewardClaims.userId, userId))

  await tx
    .update(resumeAiGenerations)
    .set({
      resumeId: null,
      result: null,
      failureReason: null,
      updatedAt: now,
    })
    .where(eq(resumeAiGenerations.userId, userId))

  // 4. Hapus seluruh konten pribadi tanpa nilai audit transaksi.
  const deletedResumes = await tx
    .delete(resumes)
    .where(eq(resumes.userId, userId))
    .returning({ id: resumes.id })

  const deletedApplications = await tx
    .delete(jobApplications)
    .where(eq(jobApplications.userId, userId))
    .returning({ id: jobApplications.id })

  await tx.delete(todos).where(eq(todos.userId, userId))
  await tx.delete(userActivityDays).where(eq(userActivityDays.userId, userId))
  await tx.delete(todoCompletionDays).where(eq(todoCompletionDays.userId, userId))
  await tx.delete(savedJobs).where(eq(savedJobs.userId, userId))
  await tx.delete(learningEnrollments).where(eq(learningEnrollments.userId, userId))
  await tx.delete(sessions).where(eq(sessions.userId, userId))
  await tx.delete(emailVerificationTokens).where(eq(emailVerificationTokens.userId, userId))
  await tx.delete(emailChangeRequests).where(eq(emailChangeRequests.userId, userId))
  await tx.delete(passwordResetTokens).where(eq(passwordResetTokens.userId, userId))

  if (preserveDeletionRequestId) {
    await tx
      .delete(accountDeletionRequests)
      .where(
        and(
          eq(accountDeletionRequests.userId, userId),
          ne(accountDeletionRequests.id, preserveDeletionRequestId),
        ),
      )
    await tx
      .update(accountDeletionRequests)
      .set({ usedAt: now })
      .where(eq(accountDeletionRequests.id, preserveDeletionRequestId))
  } else {
    await tx
      .delete(accountDeletionRequests)
      .where(eq(accountDeletionRequests.userId, userId))
  }

  // 5. Tombstone users agar catatan transaksi/audit tetap memiliki FK valid
  // namun email & identitas Google lepas sehingga pengguna bisa mendaftar ulang.
  await tx
    .update(users)
    .set({
      email: formatDeletedAccountEmail(userId),
      passwordHash: null,
      googleSub: null,
      fullName: null,
      avatarUrl: null,
      leaderboardVisible: false,
      leaderboardAlias: null,
      emailVerifiedAt: null,
      deletedAt: now,
      updatedAt: now,
    })
    .where(eq(users.id, userId))

  return {
    analysesCount: anonymizedAnalyses.length,
    resumesCount: deletedResumes.length,
    applicationsCount: deletedApplications.length,
    filesToRemove,
  }
}

async function cleanupDeletedAccountFiles(
  userId: string,
  filesToRemove: CollectedFileTarget[],
  roots: AccountDeletionStorageRoots,
  deps: Pick<AccountDeletionDeps, 'removeFile' | 'removeEmptyDir' | 'invalidateFocusCache'>,
): Promise<AccountDeletionSummary['files']> {
  const removeFile = deps.removeFile ?? removeFileSafe
  const removeEmptyDir =
    deps.removeEmptyDir ??
    (async (dirPath: string) => {
      await rmdir(dirPath)
    })
  const invalidateFocus = deps.invalidateFocusCache ?? invalidateFocusSyncCache

  const files: AccountDeletionSummary['files'] = {
    removed: 0,
    missing: 0,
    errors: 0,
  }

  for (const target of filesToRemove) {
    const safe = target.isCvFile
      ? isSafeCvPath(target.filePath, target.root)
      : isSafeStoragePath(target.filePath, target.root)

    if (!safe) {
      console.error('ACCOUNT_DELETE_UNSAFE_PATH')
      files.errors += 1
      continue
    }

    const outcome = await removeFile(target.filePath)
    if (outcome === 'removed') files.removed += 1
    else if (outcome === 'missing') files.missing += 1
    else files.errors += 1

    if (target.isCvFile) {
      const parentDir = path.dirname(path.resolve(target.filePath))
      if (isSafeCvPath(parentDir, roots.cv)) {
        await removeEmptyDir(parentDir).catch(() => undefined)
      }
    }
  }

  const userCvDir = path.join(roots.cv, userId)
  if (isSafeCvPath(userCvDir, roots.cv)) {
    await removeEmptyDir(userCvDir).catch(() => undefined)
  }

  invalidateFocus(userId)

  return files
}

export async function deleteUserAccount(
  userId: string,
  client?: AccountDeletionDbClient,
  now: Date = new Date(),
  deps: AccountDeletionDeps = {},
): Promise<AccountDeletionSummary> {
  const activeDb = await resolveDb(client)
  const roots = resolveStorageRoots(deps.storageRoots)

  const txResult = await activeDb.transaction((tx) =>
    deleteUserAccountTx(
      tx,
      userId,
      now,
      roots,
      deps.preserveDeletionRequestId,
    ),
  )

  const files = await cleanupDeletedAccountFiles(
    userId,
    txResult.filesToRemove,
    roots,
    deps,
  )

  const summary: AccountDeletionSummary = {
    analyses: txResult.analysesCount,
    resumes: txResult.resumesCount,
    applications: txResult.applicationsCount,
    files,
  }

  console.info('[account deletion] completed', { userId, ...summary })

  return summary
}

export interface CreateDeleteRequestHandlerDeps {
  getDb: () => Promise<AccountDeletionDbClient>
  getUser: () => Promise<{ id: string; email: string | null } | null>
  isAdminEmail: (email?: string | null) => boolean
  consumeRateLimit: (params: {
    key: string
    limit: number
    windowMs: number
  }) => Promise<RateLimitDecision>
  sendDeletionEmail: (email: string, token: string) => Promise<void>
  now?: () => Date
}

export function createDeleteRequestHandler(deps: CreateDeleteRequestHandlerDeps) {
  return async function POST() {
    try {
      const currentUser = await deps.getUser()
      if (!currentUser) {
        return NextResponse.json(
          { error: 'Sesi login sudah berakhir. Silakan masuk kembali.' },
          { status: 401 },
        )
      }

      if (deps.isAdminEmail(currentUser.email)) {
        return NextResponse.json(
          { error: 'Akun admin tidak dapat dihapus lewat halaman profil.' },
          { status: 403 },
        )
      }

      const activeDb = await deps.getDb()
      const [account] = await activeDb
        .select({
          id: users.id,
          email: users.email,
          deletedAt: users.deletedAt,
        })
        .from(users)
        .where(eq(users.id, currentUser.id))
        .limit(1)

      if (!account || account.deletedAt) {
        return NextResponse.json(
          { error: 'Akun tidak ditemukan atau sudah dihapus.' },
          { status: 401 },
        )
      }

      const [runningAnalysis] = await activeDb
        .select({ id: analyses.id })
        .from(analyses)
        .where(
          and(
            eq(analyses.userId, account.id),
            inArray(analyses.status, ['queued', 'processing']),
            isNull(analyses.deletedAt),
          ),
        )
        .limit(1)

      if (runningAnalysis) {
        return NextResponse.json(
          { error: 'Tunggu analisis yang sedang berjalan selesai.' },
          { status: 409 },
        )
      }

      const rateLimit = await deps.consumeRateLimit({
        key: `account-delete:${account.id}`,
        limit: ACCOUNT_DELETION_RATE_LIMIT_MAX,
        windowMs: ACCOUNT_DELETION_RATE_LIMIT_WINDOW_MS,
      })

      if (!rateLimit.allowed) {
        return NextResponse.json(
          {
            error:
              'Terlalu banyak permintaan hapus akun. Tunggu beberapa saat lalu coba lagi.',
          },
          {
            status: 429,
            headers: {
              'Retry-After': String(rateLimit.retryAfterSeconds),
            },
          },
        )
      }

      const token = generateAccountDeletionToken()
      const tokenHash = hashAccountDeletionToken(token)
      const currentTime = deps.now ? deps.now() : new Date()
      const expiresAt = new Date(
        currentTime.getTime() + ACCOUNT_DELETION_TTL_SECONDS * 1000,
      )

      const createdRequest = await activeDb.transaction(async (tx) => {
        await tx
          .update(accountDeletionRequests)
          .set({ usedAt: currentTime })
          .where(
            and(
              eq(accountDeletionRequests.userId, account.id),
              isNull(accountDeletionRequests.usedAt),
            ),
          )

        const [created] = await tx
          .insert(accountDeletionRequests)
          .values({
            userId: account.id,
            tokenHash,
            expiresAt,
          })
          .returning({ id: accountDeletionRequests.id })

        return created
      })

      if (!createdRequest) {
        throw new Error('Permintaan hapus akun gagal dibuat.')
      }

      try {
        await deps.sendDeletionEmail(account.email, token)
      } catch (emailError) {
        await activeDb
          .update(accountDeletionRequests)
          .set({ usedAt: new Date() })
          .where(eq(accountDeletionRequests.id, createdRequest.id))
          .catch(() => undefined)

        console.error(
          'ACCOUNT_DELETION_EMAIL_FAILED',
          emailError instanceof Error ? emailError.message : emailError,
        )

        return NextResponse.json(
          {
            error:
              'Email konfirmasi belum berhasil dikirim. Silakan coba lagi beberapa saat lagi.',
          },
          { status: 503 },
        )
      }

      return NextResponse.json({ ok: true })
    } catch (error) {
      console.error(
        'ACCOUNT_DELETION_REQUEST_FAILED',
        error instanceof Error ? error.message : error,
      )

      return NextResponse.json(
        { error: 'Permintaan hapus akun belum dapat diproses. Coba lagi.' },
        { status: 500 },
      )
    }
  }
}

export interface CreateDeleteConfirmHandlerDeps {
  getDb: () => Promise<AccountDeletionDbClient>
  getUser: () => Promise<{ id: string; email: string | null } | null>
  now?: () => Date
  storageRoots?: Partial<AccountDeletionStorageRoots>
  removeFile?: typeof removeFileSafe
  removeEmptyDir?: (dirPath: string) => Promise<void>
  invalidateFocusCache?: (userId: string) => void
}

export function createDeleteConfirmHandler(deps: CreateDeleteConfirmHandlerDeps) {
  return async function POST(request: Request) {
    let rawToken = ''
    try {
      const body = (await request.json().catch(() => null)) as {
        token?: unknown
      } | null
      rawToken = typeof body?.token === 'string' ? body.token.trim() : ''
    } catch {
      rawToken = ''
    }

    if (!rawToken) {
      return NextResponse.json(
        { error: 'Link konfirmasi hapus akun tidak valid atau sudah kedaluwarsa.' },
        { status: 400 },
      )
    }

    const tokenHash = hashAccountDeletionToken(rawToken)
    const currentTime = deps.now ? deps.now() : new Date()
    const roots = resolveStorageRoots(deps.storageRoots)

    try {
      const sessionUser = await deps.getUser()
      const activeDb = await deps.getDb()

      const confirmed = await activeDb.transaction(async (tx) => {
        const [record] = await tx
          .select({
            id: accountDeletionRequests.id,
            userId: accountDeletionRequests.userId,
            expiresAt: accountDeletionRequests.expiresAt,
            usedAt: accountDeletionRequests.usedAt,
            userDeletedAt: users.deletedAt,
          })
          .from(accountDeletionRequests)
          .innerJoin(users, eq(accountDeletionRequests.userId, users.id))
          .where(eq(accountDeletionRequests.tokenHash, tokenHash))
          .for('update')
          .limit(1)

        if (!record) {
          throw new AccountDeletionError(
            'Link konfirmasi hapus akun tidak valid atau sudah kedaluwarsa.',
            400,
          )
        }

        if (sessionUser && sessionUser.id !== record.userId) {
          throw new AccountDeletionError(
            'Link konfirmasi hapus akun bukan milik akun yang sedang masuk.',
            403,
          )
        }

        if (
          record.usedAt !== null ||
          record.expiresAt <= currentTime ||
          record.userDeletedAt !== null
        ) {
          throw new AccountDeletionError(
            'Link konfirmasi hapus akun tidak valid atau sudah kedaluwarsa.',
            400,
          )
        }

        const txResult = await deleteUserAccountTx(
          tx,
          record.userId,
          currentTime,
          roots,
          record.id,
        )

        return {
          userId: record.userId,
          txResult,
        }
      })

      const files = await cleanupDeletedAccountFiles(
        confirmed.userId,
        confirmed.txResult.filesToRemove,
        roots,
        deps,
      )

      console.info('[account deletion] confirmed and completed', {
        userId: confirmed.userId,
        analyses: confirmed.txResult.analysesCount,
        resumes: confirmed.txResult.resumesCount,
        applications: confirmed.txResult.applicationsCount,
        files,
      })

      const response = NextResponse.json({ ok: true })
      response.cookies.set({
        name: SESSION_COOKIE_NAME,
        value: '',
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
        maxAge: 0,
      })

      return response
    } catch (error) {
      if (error instanceof AccountDeletionError) {
        return NextResponse.json(
          { error: error.message },
          { status: error.status },
        )
      }

      console.error(
        'ACCOUNT_DELETION_CONFIRM_FAILED',
        error instanceof Error ? error.message : error,
      )

      return NextResponse.json(
        { error: 'Penghapusan akun belum dapat diselesaikan. Coba lagi.' },
        { status: 500 },
      )
    }
  }
}
