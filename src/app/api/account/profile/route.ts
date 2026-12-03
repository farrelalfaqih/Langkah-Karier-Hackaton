import { eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { z } from 'zod'

import { db } from '@/db'
import { users } from '@/db/schema/auth'
import { getCurrentUser } from '@/features/auth/server'

const LEADERBOARD_ALIAS_REGEX = /^[A-Za-z0-9 ._]+$/

const fullNameSchema = z
  .string()
  .trim()
  .min(2, 'Nama lengkap minimal 2 karakter.')
  .max(100, 'Nama lengkap maksimal 100 karakter.')

const leaderboardAliasFormatSchema = z
  .string()
  .trim()
  .min(3, 'Nama samaran minimal 3 karakter.')
  .max(24, 'Nama samaran maksimal 24 karakter.')
  .regex(
    LEADERBOARD_ALIAS_REGEX,
    'Nama samaran hanya boleh berisi huruf, angka, spasi, titik, dan garis bawah.',
  )

const requestSchema = z
  .object({
    fullName: fullNameSchema.optional(),
    leaderboardVisible: z.boolean().optional(),
    leaderboardAlias: z.string().nullable().optional(),
  })
  .superRefine((data, ctx) => {
    if (
      data.fullName === undefined &&
      data.leaderboardVisible === undefined &&
      data.leaderboardAlias === undefined
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Tidak ada perubahan profil yang dikirim.',
      })
      return
    }

    const trimmedAlias = typeof data.leaderboardAlias === 'string'
      ? data.leaderboardAlias.trim().replace(/\s+/g, ' ')
      : ''

    if (data.leaderboardVisible === true && data.leaderboardAlias !== undefined && !trimmedAlias) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['leaderboardAlias'],
        message: 'Isi nama samaran (3–24 karakter) agar tampil di peringkat.',
      })
      return
    }

    if (trimmedAlias.length > 0) {
      const aliasCheck = leaderboardAliasFormatSchema.safeParse(trimmedAlias)
      if (!aliasCheck.success) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['leaderboardAlias'],
          message: aliasCheck.error.issues[0]?.message ?? 'Nama samaran tidak valid.',
        })
      }
    }
  })

function normalizeFullName(value: string): string {
  return value.trim().replace(/\s+/g, ' ')
}

function normalizeLeaderboardAlias(value: string | null | undefined): string | null {
  if (typeof value !== 'string') return null
  const normalized = value.trim().replace(/\s+/g, ' ')
  return normalized.length > 0 ? normalized : null
}

export async function PATCH(request: Request) {
  const currentUser = await getCurrentUser()

  if (!currentUser) {
    return NextResponse.json(
      { error: 'Sesi login sudah berakhir. Silakan masuk kembali.' },
      { status: 401 },
    )
  }

  try {
    const parsed = requestSchema.safeParse(await request.json())

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Data profil tidak valid.' },
        { status: 400 },
      )
    }

    const hasFullName = parsed.data.fullName !== undefined
    const hasLeaderboard =
      parsed.data.leaderboardVisible !== undefined ||
      parsed.data.leaderboardAlias !== undefined

    const [account] = await db
      .select({
        fullName: users.fullName,
        leaderboardVisible: users.leaderboardVisible,
        leaderboardAlias: users.leaderboardAlias,
      })
      .from(users)
      .where(eq(users.id, currentUser.id))
      .limit(1)

    if (!account) {
      return NextResponse.json(
        { error: 'Akun tidak ditemukan.' },
        { status: 404 },
      )
    }

    const updateValues: {
      fullName?: string
      leaderboardVisible?: boolean
      leaderboardAlias?: string | null
      updatedAt: Date
    } = {
      updatedAt: new Date(),
    }

    if (hasFullName) {
      const fullName = normalizeFullName(parsed.data.fullName!)
      if (!hasLeaderboard && normalizeFullName(account.fullName ?? '') === fullName) {
        return NextResponse.json(
          { error: 'Nama baru sama dengan nama yang sedang digunakan.' },
          { status: 400 },
        )
      }
      updateValues.fullName = fullName
    }

    if (hasLeaderboard) {
      const nextVisible = parsed.data.leaderboardVisible ?? account.leaderboardVisible
      const nextAlias =
        parsed.data.leaderboardAlias !== undefined
          ? normalizeLeaderboardAlias(parsed.data.leaderboardAlias)
          : account.leaderboardAlias

      if (nextVisible && !nextAlias) {
        return NextResponse.json(
          { error: 'Isi nama samaran (3–24 karakter) agar tampil di peringkat.' },
          { status: 400 },
        )
      }

      updateValues.leaderboardVisible = nextVisible
      updateValues.leaderboardAlias = nextAlias
    }

    const [updated] = await db
      .update(users)
      .set(updateValues)
      .where(eq(users.id, currentUser.id))
      .returning({
        fullName: users.fullName,
        leaderboardVisible: users.leaderboardVisible,
        leaderboardAlias: users.leaderboardAlias,
        updatedAt: users.updatedAt,
      })

    if (!updated) {
      throw new Error('Profil gagal diperbarui.')
    }

    const message = hasFullName && !hasLeaderboard
      ? 'Nama lengkap berhasil diperbarui.'
      : hasLeaderboard && !hasFullName
        ? 'Pengaturan peringkat simulasi berhasil diperbarui.'
        : 'Profil berhasil diperbarui.'

    return NextResponse.json({
      ok: true,
      fullName: updated.fullName,
      leaderboardVisible: updated.leaderboardVisible,
      leaderboardAlias: updated.leaderboardAlias,
      updatedAt: updated.updatedAt.toISOString(),
      message,
    })
  } catch (error) {
    console.error(
      'ACCOUNT_PROFILE_UPDATE_FAILED',
      error instanceof Error ? error.message : error,
    )

    return NextResponse.json(
      { error: 'Profil belum dapat diperbarui. Coba lagi.' },
      { status: 500 },
    )
  }
}
