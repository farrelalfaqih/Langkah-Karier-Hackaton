import type { Metadata } from 'next'
import { and, desc, eq, gt, isNull } from 'drizzle-orm'

import { db } from '@/db'
import { emailChangeRequests, users } from '@/db/schema/auth'
import { isAdminEmail, requireUser } from '@/features/auth/server'
import { isGoogleOAuthConfigured } from '@/lib/auth/google-oauth'
import { ProfileSettingsForm } from '@/features/account/components/ProfileSettingsForm'
import { getResumeAiPassSummary } from '@/features/resume-builder/services/resume-ai-pass.service'
import { getCreditSummary } from '@/features/wallet/services/wallet.service'

export const metadata: Metadata = {
  title: 'Profil Saya — Langkah Karier',
}

export default async function ProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ google?: string; msg?: string }>
}) {
  const currentUser = await requireUser('/dashboard/profil')
  const { google: googleParam, msg: googleMessage } = await searchParams
  const now = new Date()

  const [[account], [pendingEmail], plan, credits] = await Promise.all([
    db
      .select({
        email: users.email,
        fullName: users.fullName,
        leaderboardVisible: users.leaderboardVisible,
        leaderboardAlias: users.leaderboardAlias,
        emailVerifiedAt: users.emailVerifiedAt,
        updatedAt: users.updatedAt,
        googleSub: users.googleSub,
        avatarUrl: users.avatarUrl,
        passwordHash: users.passwordHash,
      })
      .from(users)
      .where(eq(users.id, currentUser.id))
      .limit(1),
    db
      .select({
        email: emailChangeRequests.newEmail,
        expiresAt: emailChangeRequests.expiresAt,
      })
      .from(emailChangeRequests)
      .where(and(
        eq(emailChangeRequests.userId, currentUser.id),
        isNull(emailChangeRequests.completedAt),
        isNull(emailChangeRequests.cancelledAt),
        gt(emailChangeRequests.expiresAt, now),
      ))
      .orderBy(desc(emailChangeRequests.createdAt))
      .limit(1),
    getResumeAiPassSummary(currentUser.id).catch(() => null),
    getCreditSummary(currentUser.id).catch(() => null),
  ])

  if (!account) {
    throw new Error('Data akun tidak ditemukan.')
  }

  const googleNotice = googleParam === 'connected'
    ? { kind: 'connected' as const, message: null as string | null }
    : googleParam === 'error'
      ? { kind: 'error' as const, message: googleMessage ?? 'Akun Google belum berhasil ditautkan.' }
      : null

  return (
    <ProfileSettingsForm
      account={{
        fullName: account.fullName?.trim() || account.email.split('@')[0] || 'Pengguna',
        email: account.email,
        emailVerified: Boolean(account.emailVerifiedAt),
        updatedAt: account.updatedAt.toISOString(),
      }}
      leaderboard={{
        visible: account.leaderboardVisible,
        alias: account.leaderboardAlias,
      }}
      plan={{
        name: plan?.hasPackage ? 'Langkah Go' : 'Free',
        active: Boolean(plan?.hasPackage),
        validUntil: plan?.validUntil ?? null,
      }}
      pendingEmail={pendingEmail ? {
        email: pendingEmail.email,
        expiresAt: pendingEmail.expiresAt.toISOString(),
      } : null}
      googleAccount={{
        linked: Boolean(account.googleSub),
        hasPassword: Boolean(account.passwordHash),
        available: isGoogleOAuthConfigured(),
      }}
      googleNotice={googleNotice}
      creditBalance={credits?.totalCredits ?? 0}
      isAdmin={isAdminEmail(account.email)}
    />
  )
}
