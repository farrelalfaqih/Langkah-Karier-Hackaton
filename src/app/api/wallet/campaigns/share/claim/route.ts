import { randomUUID } from 'crypto'
import { mkdir, unlink, writeFile } from 'fs/promises'
import path from 'path'

import { and, desc, eq, gt, inArray } from 'drizzle-orm'
import { NextResponse } from 'next/server'

import { db } from '@/db'
import { campaignRewardClaims } from '@/db/schema/wallet'
import { getCurrentUser } from '@/features/auth/server'
import { getShareCampaignCooldownHours, getShareCampaignRewardCredits } from '@/features/wallet/lib/config'

export const runtime = 'nodejs'
const STORAGE_ROOT = '/var/lib/langkahkarier/storage/campaign-proofs'
const ALLOWED = { 'image/jpeg': 'jpg', 'image/png': 'png' } as const

export async function POST(request: Request) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: 'Silakan masuk terlebih dahulu.' }, { status: 401 })
  const form = await request.formData().catch(() => null)
  const proof = form?.get('proof')
  if (!(proof instanceof File)) return NextResponse.json({ error: 'Bukti kampanye wajib diunggah.' }, { status: 400 })
  if (proof.size > 5 * 1024 * 1024) return NextResponse.json({ error: 'Ukuran bukti maksimal 5 MB.' }, { status: 413 })
  const extension = ALLOWED[proof.type as keyof typeof ALLOWED]
  if (!extension) return NextResponse.json({ error: 'Bukti harus berupa JPG atau PNG.' }, { status: 400 })

  const cooldown = new Date(Date.now() - getShareCampaignCooldownHours() * 3_600_000)
  const [recent] = await db.select({ status: campaignRewardClaims.status }).from(campaignRewardClaims).where(and(
    eq(campaignRewardClaims.userId, user.id), eq(campaignRewardClaims.campaignCode, 'SHARE_SOCIAL'),
    inArray(campaignRewardClaims.status, ['pending_review', 'approved']), gt(campaignRewardClaims.createdAt, cooldown),
  )).orderBy(desc(campaignRewardClaims.createdAt)).limit(1)
  if (recent) return NextResponse.json({ error: recent.status === 'pending_review' ? 'Bukti sebelumnya masih menunggu verifikasi.' : `Bonus kampanye hanya dapat diajukan sekali setiap ${getShareCampaignCooldownHours()} jam.` }, { status: 409 })

  const claimId = randomUUID()
  const proofPath = path.join(STORAGE_ROOT, user.id, claimId, `proof.${extension}`)
  try {
    await mkdir(path.dirname(proofPath), { recursive: true })
    await writeFile(proofPath, Buffer.from(await proof.arrayBuffer()), { flag: 'wx' })
    const [claim] = await db.insert(campaignRewardClaims).values({ id: claimId, userId: user.id, campaignCode: 'SHARE_SOCIAL', proofPath, rewardQuantity: getShareCampaignRewardCredits() }).returning()
    return NextResponse.json({ claim }, { status: 201 })
  } catch (error) {
    await unlink(proofPath).catch(() => undefined)
    console.error('[campaign/share/claim]', error)
    return NextResponse.json({ error: 'Bukti belum dapat dikirim.' }, { status: 500 })
  }
}
