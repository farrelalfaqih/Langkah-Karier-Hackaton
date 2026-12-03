import { and, eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { z } from 'zod'

import { db } from '@/db'
import { tryoutAttempts, tryoutExams } from '@/db/schema/tryouts'
import { getCurrentUser } from '@/features/auth/server'
import { markSmartTodosDoneBySource, safeRecordActivity } from '@/features/todos/services/todo.service'
import { isAttemptReviewLocked } from '@/features/tryouts/simulation'
import { parseJsonBody } from '@/lib/http/parse-json'

export const runtime = 'nodejs'

const reviewDoneSchema = z.object({
  attemptId: z.string().uuid(),
  subtopicSlug: z.string().trim().min(1).max(120).optional(),
})

export async function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const user = await getCurrentUser()
  if (!user) {
    return NextResponse.json({ error: 'Silakan masuk terlebih dahulu.' }, { status: 401 })
  }

  const { slug } = await params
  const parsed = await parseJsonBody(request, reviewDoneSchema, 'Data sesi tryout tidak valid.')
  if (!parsed.ok) {
    return parsed.response
  }

  const [attempt] = await db
    .select({
      id: tryoutAttempts.id,
      status: tryoutAttempts.status,
      isRanked: tryoutAttempts.isRanked,
      mode: tryoutExams.mode,
      simulationOpensAt: tryoutExams.simulationOpensAt,
      simulationClosesAt: tryoutExams.simulationClosesAt,
    })
    .from(tryoutAttempts)
    .innerJoin(tryoutExams, eq(tryoutAttempts.examId, tryoutExams.id))
    .where(and(
      eq(tryoutAttempts.id, parsed.data.attemptId),
      eq(tryoutAttempts.userId, user.id),
      eq(tryoutExams.slug, slug),
    ))
    .limit(1)

  if (!attempt) {
    return NextResponse.json({ error: 'Hasil tryout tidak ditemukan.' }, { status: 404 })
  }

  if (attempt.status !== 'completed') {
    return NextResponse.json({ error: 'Tryout harus selesai sebelum menandai review.' }, { status: 400 })
  }

  const now = new Date()
  if (isAttemptReviewLocked(
    {
      mode: attempt.mode,
      simulationOpensAt: attempt.simulationOpensAt,
      simulationClosesAt: attempt.simulationClosesAt,
    },
    { isRanked: attempt.isRanked },
    now,
  )) {
    return NextResponse.json({ error: 'Pembahasan belum dibuka hingga simulasi ditutup.' }, { status: 403 })
  }
  const prefix = parsed.data.subtopicSlug
    ? `review_tryout:${attempt.id}:${parsed.data.subtopicSlug}`
    : `review_tryout:${attempt.id}:`

  const updatedCount = await markSmartTodosDoneBySource(
    user.id,
    {
      kind: 'review_tryout',
      sourceId: attempt.id,
      dedupeKeyPrefix: prefix,
    },
    db,
    now,
  )

  await safeRecordActivity(user.id, 'review', now, db, { sourceId: attempt.id })

  return NextResponse.json({ ok: true, updatedCount })
}
