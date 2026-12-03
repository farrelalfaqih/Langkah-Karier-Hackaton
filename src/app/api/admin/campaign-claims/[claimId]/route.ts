import { and, eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { z } from 'zod'

import { db } from '@/db'
import { campaignRewardClaims } from '@/db/schema/wallet'
import { requireAdminApi } from '@/features/auth/server'
import { grantAnalysisCredits } from '@/features/wallet/services/wallet.service'

const ActionSchema = z.object({ action: z.enum(['approve', 'reject']), reason: z.string().trim().max(1000).optional() })

export async function POST(request: Request, context: { params: Promise<{ claimId: string }> }) {
  const auth = await requireAdminApi()
  if (!auth.ok) return auth.response
  const admin = auth.user
  const { claimId } = await context.params
  if (!z.uuid().safeParse(claimId).success) {
    return NextResponse.json({ error: 'ID pengajuan tidak valid.' }, { status: 400 })
  }
  const parsed = ActionSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success || (parsed.data.action === 'reject' && (parsed.data.reason?.length ?? 0) < 3)) return NextResponse.json({ error: 'Aksi atau alasan penolakan tidak valid.' }, { status: 400 })
  const [claim] = await db.select().from(campaignRewardClaims).where(and(eq(campaignRewardClaims.id, claimId), eq(campaignRewardClaims.status, 'pending_review'))).limit(1)
  if (!claim) return NextResponse.json({ error: 'Pengajuan tidak ditemukan atau sudah ditinjau.' }, { status: 404 })
  if (parsed.data.action === 'reject') {
    await db.update(campaignRewardClaims).set({ status: 'rejected', rejectionReason: parsed.data.reason, reviewedBy: admin.id, reviewedAt: new Date(), updatedAt: new Date() }).where(and(eq(campaignRewardClaims.id, claim.id), eq(campaignRewardClaims.status, 'pending_review')))
    return NextResponse.json({ success: true })
  }
  try {
    const grant = await grantAnalysisCredits({ userId: claim.userId, sourceType: 'campaign_claim', sourceId: claim.id, quantity: claim.rewardQuantity })
    await db.update(campaignRewardClaims).set({ status: 'approved', creditGrantId: grant.id, reviewedBy: admin.id, reviewedAt: new Date(), rejectionReason: null, updatedAt: new Date() }).where(and(eq(campaignRewardClaims.id, claim.id), eq(campaignRewardClaims.status, 'pending_review')))
    return NextResponse.json({ success: true, credits: claim.rewardQuantity })
  } catch (error) {
    console.error('[admin/campaign-claim]', error)
    return NextResponse.json({ error: 'Kredit belum dapat diberikan. Pengajuan tetap menunggu.' }, { status: 500 })
  }
}
