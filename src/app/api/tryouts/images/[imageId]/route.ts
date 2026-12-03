import { and, eq, or } from 'drizzle-orm'
import { NextResponse } from 'next/server'

import { db } from '@/db'
import { tryoutExamQuestions, tryoutExams, tryoutQuestions } from '@/db/schema/tryouts'
import { getCurrentUser, isAdminEmail } from '@/features/auth/server'
import { isValidTryoutImageId, readTryoutImage } from '@/features/tryouts/tryout-image.storage'

export const runtime = 'nodejs'

export async function GET(_request: Request, context: { params: Promise<{ imageId: string }> }) {
  const { imageId } = await context.params
  if (!isValidTryoutImageId(imageId)) {
    return NextResponse.json({ error: 'Gambar tidak ditemukan.' }, { status: 404 })
  }

  let isPublic = false
  try {
    const [linked] = await db
      .select({ id: tryoutQuestions.id })
      .from(tryoutQuestions)
      .innerJoin(tryoutExamQuestions, eq(tryoutExamQuestions.questionId, tryoutQuestions.id))
      .innerJoin(tryoutExams, eq(tryoutExams.id, tryoutExamQuestions.examId))
      .where(and(
        eq(tryoutExams.status, 'published'),
        or(
          eq(tryoutQuestions.questionImageId, imageId),
          eq(tryoutQuestions.explanationImageId, imageId),
        ),
      ))
      .limit(1)

    isPublic = Boolean(linked)
  } catch {
    return NextResponse.json({ error: 'Gambar tidak ditemukan.' }, { status: 404 })
  }
  if (!isPublic) {
    const user = await getCurrentUser()
    isPublic = Boolean(user && isAdminEmail(user.email))
  }
  if (!isPublic) return NextResponse.json({ error: 'Gambar tidak ditemukan.' }, { status: 404 })
  try {
    const { data, mime } = await readTryoutImage(imageId)
    return new NextResponse(data, { headers: {
      'Content-Type': mime,
      // ID gambar selalu UUID baru saat upload dan ditulis dengan flag eksklusif (wx), tidak pernah dipakai ulang.
      'Cache-Control': 'private, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    } })
  } catch {
    return NextResponse.json({ error: 'Gambar tidak ditemukan.' }, { status: 404 })
  }
}
