import { and, desc, eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { z } from 'zod'

import { db } from '@/db'
import { learningCourses, learningCourseVersions, learningEnrollments } from '@/db/schema/learning'
import { consumeWindowRateLimit } from '@/features/auth/security/rate-limit-store'
import { getCurrentUser } from '@/features/auth/server'

const ENROLL_RATE_LIMIT_MAX = 15
const ENROLL_RATE_LIMIT_WINDOW_MS = 60_000

export async function POST(_request: Request, { params }: { params: Promise<{ courseId: string }> }) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: 'Masuk akun terlebih dahulu.' }, { status: 401 })

  const { courseId } = await params
  if (!z.uuid().safeParse(courseId).success) {
    return NextResponse.json({ error: 'Kelas tidak valid.' }, { status: 400 })
  }

  const rateLimit = await consumeWindowRateLimit({
    key: `learning-enroll:${user.id}`,
    limit: ENROLL_RATE_LIMIT_MAX,
    windowMs: ENROLL_RATE_LIMIT_WINDOW_MS,
  })
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: 'Terlalu banyak permintaan pendaftaran kelas. Tunggu beberapa saat lalu coba lagi.' },
      { status: 429, headers: { 'Retry-After': String(rateLimit.retryAfterSeconds) } },
    )
  }

  try {
    const [publishedVersion] = await db
      .select({ versionId: learningCourseVersions.id })
      .from(learningCourses)
      .innerJoin(learningCourseVersions, eq(learningCourseVersions.courseId, learningCourses.id))
      .where(and(
        eq(learningCourses.id, courseId),
        eq(learningCourses.status, 'published'),
        eq(learningCourseVersions.status, 'published'),
      ))
      .orderBy(desc(learningCourseVersions.versionNumber))
      .limit(1)

    if (!publishedVersion) {
      return NextResponse.json({ error: 'Kelas atau materi kelas belum tersedia.' }, { status: 404 })
    }

    await db
      .insert(learningEnrollments)
      .values({ userId: user.id, courseId, courseVersionId: publishedVersion.versionId })
      .onConflictDoNothing()

    const [enrollment] = await db
      .select({ id: learningEnrollments.id })
      .from(learningEnrollments)
      .where(and(eq(learningEnrollments.userId, user.id), eq(learningEnrollments.courseId, courseId)))
      .limit(1)

    return NextResponse.json({ enrollmentId: enrollment.id })
  } catch (error) {
    console.error('LEARNING_ENROLL_FAILED', error instanceof Error ? error.message : error)
    return NextResponse.json({ error: 'Pendaftaran kelas belum dapat diproses. Coba lagi.' }, { status: 500 })
  }
}
