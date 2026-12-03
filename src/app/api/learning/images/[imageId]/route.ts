import { eq } from 'drizzle-orm'

import { db } from '@/db'
import { learningMedia } from '@/db/schema/learning'
import { getCurrentUser } from '@/features/auth/server'
import { readLearningImage } from '@/features/learning/image.storage'

export const runtime = 'nodejs'

export async function GET(_request: Request, { params }: { params: Promise<{ imageId: string }> }) {
  if (!await getCurrentUser()) return new Response(null, { status: 401 })
  const { imageId } = await params
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(imageId)) return new Response(null, { status: 404 })
  const [row] = await db.select({ id: learningMedia.id }).from(learningMedia).where(eq(learningMedia.id, imageId)).limit(1)
  if (!row) return new Response(null, { status: 404 })
  const data = await readLearningImage(imageId).catch(() => null)
  if (!data) return new Response(null, { status: 404 })
  return new Response(new Uint8Array(data), { headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'private, max-age=86400', 'X-Content-Type-Options': 'nosniff' } })
}
