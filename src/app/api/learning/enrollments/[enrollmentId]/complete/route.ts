import { and, eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { z } from 'zod'

import { db } from '@/db'
import { learningCourseVersions, learningEnrollments, learningLessonProgress } from '@/db/schema/learning'
import { consumeWindowRateLimit } from '@/features/auth/security/rate-limit-store'
import { getCurrentUser } from '@/features/auth/server'
import { syncLearningCompletion } from '@/features/learning/progress'
import { safeRecordActivity } from '@/features/todos/services/todo.service'
import { parseJsonBody } from '@/lib/http/parse-json'

const COMPLETE_RATE_LIMIT_MAX = 60
const COMPLETE_RATE_LIMIT_WINDOW_MS = 60_000

const completeLessonSchema = z.object({
  lessonId: z.uuid(),
})

export async function POST(request: Request, { params }: { params: Promise<{ enrollmentId: string }> }) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: 'Masuk akun terlebih dahulu.' }, { status: 401 })

  const { enrollmentId } = await params
  if (!z.uuid().safeParse(enrollmentId).success) {
    return NextResponse.json({ error: 'Materi tidak valid.' }, { status: 400 })
  }

  const rateLimit = await consumeWindowRateLimit({
    key: `learning-complete:${user.id}`,
    limit: COMPLETE_RATE_LIMIT_MAX,
    windowMs: COMPLETE_RATE_LIMIT_WINDOW_MS,
  })
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: 'Terlalu banyak permintaan simpan progres materi. Coba lagi sebentar.' },
      { status: 429, headers: { 'Retry-After': String(rateLimit.retryAfterSeconds) } },
    )
  }

  const parsed = await parseJsonBody(request, completeLessonSchema, 'Materi tidak valid.')
  if (!parsed.ok) return parsed.response

  try {
    const [enrollment] = await db
      .select({
        courseId: learningEnrollments.courseId,
        content: learningCourseVersions.content,
      })
      .from(learningEnrollments)
      .innerJoin(learningCourseVersions, eq(learningCourseVersions.id, learningEnrollments.courseVersionId))
      .where(and(eq(learningEnrollments.id, enrollmentId), eq(learningEnrollments.userId, user.id)))
      .limit(1)

    if (!enrollment) {
      return NextResponse.json({ error: 'Pendaftaran tidak ditemukan.' }, { status: 404 })
    }

    if (!enrollment.content.modules.some((module) => module.lessons.some((lesson) => lesson.id === parsed.data.lessonId))) {
      return NextResponse.json({ error: 'Materi tidak ada dalam kelas ini.' }, { status: 400 })
    }

    await db
      .insert(learningLessonProgress)
      .values({ enrollmentId, lessonId: parsed.data.lessonId })
      .onConflictDoNothing()

    const progress = await syncLearningCompletion(enrollmentId, enrollment.content)
    await safeRecordActivity(user.id, 'learning', new Date(), db, { sourceId: enrollment.courseId })
    return NextResponse.json({ progress })
  } catch (error) {
    console.error('LEARNING_COMPLETE_FAILED', error instanceof Error ? error.message : error)
    return NextResponse.json({ error: 'Progres materi belum dapat disimpan. Coba lagi.' }, { status: 500 })
  }
}
