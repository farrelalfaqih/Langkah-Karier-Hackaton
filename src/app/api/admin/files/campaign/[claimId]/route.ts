import { readFile } from 'fs/promises'
import path from 'path'
import { eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'

import { db } from '@/db'
import { campaignRewardClaims } from '@/db/schema/wallet'
import { getCurrentUser, isAdminEmail } from '@/features/auth/server'

const ROOT = '/var/lib/langkahkarier/storage/campaign-proofs'
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export const runtime = 'nodejs'

export async function GET(_request: Request, context: { params: Promise<{ claimId: string }> }) {
  const user = await getCurrentUser()
  if (!user || !isAdminEmail(user.email)) return NextResponse.json({ error: 'Akses ditolak.' }, { status: 403 })
  const { claimId } = await context.params
  if (!UUID_RE.test(claimId)) return NextResponse.json({ error: 'Bukti tidak ditemukan.' }, { status: 404 })
  const [claim] = await db.select({ proofPath: campaignRewardClaims.proofPath }).from(campaignRewardClaims).where(eq(campaignRewardClaims.id, claimId)).limit(1)
  if (!claim?.proofPath) return NextResponse.json({ error: 'Bukti tidak ditemukan.' }, { status: 404 })
  const resolved = path.resolve(claim.proofPath)
  if (!resolved.startsWith(`${path.resolve(ROOT)}${path.sep}`)) return NextResponse.json({ error: 'Bukti tidak ditemukan.' }, { status: 404 })
  try {
    const data = await readFile(resolved)
    const contentType = path.extname(resolved).toLowerCase() === '.png' ? 'image/png' : 'image/jpeg'
    return new NextResponse(data, { headers: { 'Content-Type': contentType, 'Cache-Control': 'private, no-store' } })
  } catch { return NextResponse.json({ error: 'Bukti tidak dapat dibaca.' }, { status: 404 }) }
}
