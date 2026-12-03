import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { and, desc, eq } from 'drizzle-orm'

import { db } from '@/db'
import { learningCourses, learningCourseVersions, learningEnrollments } from '@/db/schema/learning'
import { requireUser } from '@/features/auth/server'
import { LearningCourseView } from '@/features/learning/components/LearningCourseView'
import { getLearningProgress } from '@/features/learning/progress'
import { learningCourseMetadata, publicLearningContent } from '@/features/learning/validation'

export const metadata: Metadata = { title: 'Belajar — Langkah Karier' }

export default async function LearningCoursePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const user = await requireUser(`/dashboard/kelas/${slug}`)
  const [course] = await db.select().from(learningCourses).where(eq(learningCourses.slug, slug)).limit(1)
  if (!course) notFound()
  const [enrollment] = await db.select().from(learningEnrollments).where(and(eq(learningEnrollments.userId, user.id), eq(learningEnrollments.courseId, course.id))).limit(1)
  if (course.status !== 'published' && !enrollment) notFound()
  const [version] = enrollment
    ? await db.select().from(learningCourseVersions).where(eq(learningCourseVersions.id, enrollment.courseVersionId)).limit(1)
    : await db.select().from(learningCourseVersions).where(and(eq(learningCourseVersions.courseId, course.id), eq(learningCourseVersions.status, 'published'))).orderBy(desc(learningCourseVersions.versionNumber)).limit(1)
  if (!version) notFound()
  const progress = enrollment ? await getLearningProgress(enrollment.id, version.content) : null
  const metadata = learningCourseMetadata(version.content, course)
  return <LearningCourseView course={{ id: course.id, title: metadata.title, summary: metadata.summary }} content={publicLearningContent(version.content)} enrollmentId={enrollment?.id ?? null} initialProgress={progress} />
}
