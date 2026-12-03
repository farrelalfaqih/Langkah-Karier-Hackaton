import type { Metadata } from 'next'
import { asc, desc, eq } from 'drizzle-orm'

import { db } from '@/db'
import { learningCategories, learningCourses, learningCourseVersions, learningEnrollments } from '@/db/schema/learning'
import { requireAdmin } from '@/features/auth/server'
import { LearningAdminPanel, type AdminLearningCourse } from '@/features/learning/components/LearningAdminPanel'
import { learningCourseMetadata } from '@/features/learning/validation'

export const metadata: Metadata = { title: 'Kelola Kelas — Langkah Karier', robots: { index: false, follow: false } }

export default async function AdminLearningPage() {
  await requireAdmin()
  const [courses, versions, enrollments, categories] = await Promise.all([
    db.select().from(learningCourses).orderBy(desc(learningCourses.updatedAt)).limit(200),
    db.select().from(learningCourseVersions).orderBy(desc(learningCourseVersions.versionNumber)),
    db.select({ courseId: learningEnrollments.courseId }).from(learningEnrollments),
    db.select({ id: learningCategories.id, slug: learningCategories.slug, name: learningCategories.name }).from(learningCategories).where(eq(learningCategories.isActive, true)).orderBy(asc(learningCategories.sortOrder), asc(learningCategories.name)),
  ])
  const data: AdminLearningCourse[] = courses.map((course) => {
    const relevant = versions.filter((version) => version.courseId === course.id)
    const selected = relevant.find((version) => version.status === 'draft') ?? relevant[0]
    const metadata = learningCourseMetadata(selected?.content ?? { modules: [] }, course)
    return { id: course.id, ...metadata, status: course.status as AdminLearningCourse['status'], content: selected?.content ?? { modules: [] }, versionNumber: selected?.versionNumber ?? 1, hasDraft: selected?.status === 'draft', participants: enrollments.filter((item) => item.courseId === course.id).length }
  })
  return <LearningAdminPanel initialCourses={data} initialCategories={categories} />
}
