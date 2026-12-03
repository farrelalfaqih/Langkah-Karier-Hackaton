import { eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { z } from 'zod'

import { db } from '@/db'
import { trainingPrograms } from '@/db/schema/training'
import { getCurrentUser, isAdminEmail } from '@/features/auth/server'
import { readTrainingImage } from '@/features/training/training-image.storage'

export const runtime = 'nodejs'

export async function GET(_request: Request, context: { params: Promise<{ programId: string }> }) {
  const { programId } = await context.params
  if (!z.uuid().safeParse(programId).success) return NextResponse.json({ error: 'Gambar tidak ditemukan.' }, { status: 404 })
  const [program] = await db.select({
    status: trainingPrograms.status,
    imagePath: trainingPrograms.imagePath,
    imageMime: trainingPrograms.imageMime,
    updatedAt: trainingPrograms.updatedAt,
  }).from(trainingPrograms).where(eq(trainingPrograms.id, programId)).limit(1)
  if (!program?.imagePath || !program.imageMime) return NextResponse.json({ error: 'Gambar tidak ditemukan.' }, { status: 404 })
  if (program.status !== 'published') {
    const user = await getCurrentUser()
    if (!user || !isAdminEmail(user.email)) return NextResponse.json({ error: 'Gambar tidak ditemukan.' }, { status: 404 })
  }
  try {
    const data = await readTrainingImage(program.imagePath)
    return new NextResponse(data, { headers: {
      'Content-Type': program.imageMime,
      'Cache-Control': program.status === 'published' ? 'public, max-age=3600, stale-while-revalidate=86400' : 'private, no-store',
      'Last-Modified': program.updatedAt.toUTCString(),
      'X-Content-Type-Options': 'nosniff',
    } })
  } catch {
    return NextResponse.json({ error: 'Gambar tidak ditemukan.' }, { status: 404 })
  }
}
