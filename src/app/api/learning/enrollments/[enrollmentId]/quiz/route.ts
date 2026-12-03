import { and, eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { z } from 'zod'

import { db } from '@/db'
import { learningCourseVersions, learningEnrollments, learningQuizAttempts } from '@/db/schema/learning'
import { consumeWindowRateLimit } from '@/features/auth/security/rate-limit-store'
import { getCurrentUser } from '@/features/auth/server'
import { syncLearningCompletion } from '@/features/learning/progress'
import { safeRecordActivity } from '@/features/todos/services/todo.service'
import { parseJsonBody } from '@/lib/http/parse-json'

const QUIZ_RATE_LIMIT_MAX = 20
const QUIZ_RATE_LIMIT_WINDOW_MS = 60_000

const quizSubmissionSchema = z.object({
  quizId: z.uuid(),
  answers: z.record(z.string(), z.number().int().nonnegative()),
})

export async function POST(request: Request, { params }: { params: Promise<{ enrollmentId: string }> }) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: 'Masuk akun terlebih dahulu.' }, { status: 401 })

  const { enrollmentId } = await params
  if (!z.uuid().safeParse(enrollmentId).success) {
    return NextResponse.json({ error: 'Jawaban kuis tidak valid.' }, { status: 400 })
  }

  const rateLimit = await consumeWindowRateLimit({
    key: `learning-quiz:${user.id}`,
    limit: QUIZ_RATE_LIMIT_MAX,
    windowMs: QUIZ_RATE_LIMIT_WINDOW_MS,
  })
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: 'Terlalu banyak percobaan kirim kuis. Tunggu beberapa saat lalu coba lagi.' },
      { status: 429, headers: { 'Retry-After': String(rateLimit.retryAfterSeconds) } },
    )
  }

  const parsed = await parseJsonBody(request, quizSubmissionSchema, 'Jawaban kuis tidak valid.')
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

    const quiz = enrollment.content.modules.find((module) => module.quiz?.id === parsed.data.quizId)?.quiz
    if (!quiz) {
      return NextResponse.json({ error: 'Kuis tidak ada dalam kelas ini.' }, { status: 400 })
    }

    if (quiz.questions.length === 0) {
      return NextResponse.json({ error: 'Kuis belum memiliki pertanyaan.' }, { status: 422 })
    }

    const answers: Record<string, number> = {}
    for (const question of quiz.questions) {
      const answer = parsed.data.answers[question.id]
      if (!Number.isInteger(answer) || answer < 0 || answer >= question.options.length) {
        return NextResponse.json({ error: 'Jawab semua pertanyaan sebelum mengirim kuis.' }, { status: 400 })
      }
      answers[question.id] = answer
    }

    const correctCount = quiz.questions.filter((question) => answers[question.id] === question.correctIndex).length
    const score = Math.round((correctCount / quiz.questions.length) * 100)
    const passed = score >= quiz.passingPercent

    await db.insert(learningQuizAttempts).values({
      enrollmentId,
      quizId: quiz.id,
      answers,
      correctCount,
      totalCount: quiz.questions.length,
      passed,
    })

    const progress = await syncLearningCompletion(enrollmentId, enrollment.content)
    if (passed) {
      await safeRecordActivity(user.id, 'learning', new Date(), db, { sourceId: enrollment.courseId })
    }

    return NextResponse.json({
      score,
      passed,
      passingPercent: quiz.passingPercent,
      review: quiz.questions.map((question) => ({
        id: question.id,
        correctIndex: question.correctIndex,
        explanation: question.explanation,
      })),
      progress,
    })
  } catch (error) {
    console.error('LEARNING_QUIZ_SUBMIT_FAILED', error instanceof Error ? error.message : error)
    return NextResponse.json({ error: 'Jawaban kuis belum dapat diproses. Coba lagi.' }, { status: 500 })
  }
}
