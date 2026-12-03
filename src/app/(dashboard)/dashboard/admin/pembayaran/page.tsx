import type { Metadata } from 'next'
import { desc, eq, inArray } from 'drizzle-orm'

import { db } from '@/db'
import { users } from '@/db/schema/auth'
import { campaignRewardClaims } from '@/db/schema/wallet'
import { AdminAutoRefresh } from '@/features/admin/components/AdminAutoRefresh'
import {
  VerificationCenter,
  type VerificationClaim,
} from '@/features/admin/components/VerificationCenter'
import { requireAdmin } from '@/features/auth/server'

export const metadata: Metadata = {
  title: 'Pusat Verifikasi — Langkah Karier',
}

const jakartaDay = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Jakarta',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

export default async function DashboardAdminVerificationPage() {
  await requireAdmin()

  const rows = await db
    .select({
      id: campaignRewardClaims.id,
      userEmail: users.email,
      userName: users.fullName,
      campaignCode: campaignRewardClaims.campaignCode,
      status: campaignRewardClaims.status,
      rewardQuantity: campaignRewardClaims.rewardQuantity,
      reviewedBy: campaignRewardClaims.reviewedBy,
      reviewedAt: campaignRewardClaims.reviewedAt,
      rejectionReason: campaignRewardClaims.rejectionReason,
      createdAt: campaignRewardClaims.createdAt,
    })
    .from(campaignRewardClaims)
    .innerJoin(users, eq(users.id, campaignRewardClaims.userId))
    .orderBy(desc(campaignRewardClaims.createdAt))
    .limit(300)

  const reviewerIds = [
    ...new Set(rows.map((row) => row.reviewedBy).filter((id): id is string => Boolean(id))),
  ]
  const reviewers = reviewerIds.length
    ? await db
        .select({ id: users.id, email: users.email, fullName: users.fullName })
        .from(users)
        .where(inArray(users.id, reviewerIds))
    : []
  const reviewerMap = new Map(reviewers.map((reviewer) => [reviewer.id, reviewer]))

  const claims: VerificationClaim[] = rows.map((row) => {
    const reviewer = row.reviewedBy ? reviewerMap.get(row.reviewedBy) : undefined

    return {
      id: row.id,
      userName: row.userName,
      userEmail: row.userEmail,
      campaignCode: row.campaignCode,
      rewardQuantity: row.rewardQuantity,
      status: row.status as VerificationClaim['status'],
      proofUrl: `/api/admin/files/campaign/${row.id}`,
      createdAt: row.createdAt.toISOString(),
      reviewedAt: row.reviewedAt?.toISOString() ?? null,
      reviewerName: reviewer?.fullName ?? null,
      reviewerEmail: reviewer?.email ?? null,
      rejectionReason: row.rejectionReason,
    }
  })

  const pendingClaims = claims.filter((claim) => claim.status === 'pending_review')
  const historyClaims = claims.filter((claim) => claim.status !== 'pending_review')
  const today = jakartaDay.format(new Date())
  const processedToday = historyClaims.filter(
    (claim) => claim.reviewedAt && jakartaDay.format(new Date(claim.reviewedAt)) === today,
  )
  const approvedCreditsToday = processedToday
    .filter((claim) => claim.status === 'approved')
    .reduce((total, claim) => total + claim.rewardQuantity, 0)

  return (
    <div className="mx-auto max-w-[1380px]">
      <AdminAutoRefresh intervalMs={30000} />
      <VerificationCenter
        pendingClaims={pendingClaims}
        historyClaims={historyClaims}
        stats={{
          pending: pendingClaims.length,
          processedToday: processedToday.length,
          approvedCreditsToday,
        }}
      />
    </div>
  )
}
