import type { Metadata } from 'next'
import Link from 'next/link'
import { desc, eq, inArray, or } from 'drizzle-orm'
import { ArrowRight, CheckCircle2 } from 'lucide-react'
// Ikon bertema: ikon terang di tema biasa, ikon Halloween di tema Halloween (lihat theme-icons.ts).
import { BookOpen } from '@/components/ui/theme-icons'

import { DashboardHero } from '@/components/dashboard/DashboardHero'
import { db } from '@/db'
import { learningCategories, learningCourses, learningCourseVersions, learningEnrollments } from '@/db/schema/learning'
import { requireUser } from '@/features/auth/server'
import { learningCourseMetadata } from '@/features/learning/validation'

export const metadata: Metadata = { title: 'Kelas Persiapan — Langkah Karier' }

export default async function LearningCataloguePage({ searchParams }: { searchParams: Promise<{ kategori?: string }> }) {
  const user = await requireUser('/dashboard/kelas')
  const { kategori } = await searchParams
  const enrollments = await db.select({ courseId: learningEnrollments.courseId, courseVersionId: learningEnrollments.courseVersionId, status: learningEnrollments.status }).from(learningEnrollments).where(eq(learningEnrollments.userId, user.id))
  const enrolledIds = enrollments.map((item) => item.courseId)
  const courses = await db.select().from(learningCourses).where(or(eq(learningCourses.status, 'published'), ...(enrolledIds.length ? [inArray(learningCourses.id, enrolledIds)] : []))).orderBy(desc(learningCourses.updatedAt)).limit(100)
  const versions = courses.length ? await db.select().from(learningCourseVersions).where(inArray(learningCourseVersions.courseId, courses.map((course) => course.id))).orderBy(desc(learningCourseVersions.versionNumber)) : []
  const categories = await db.select({ id: learningCategories.id, slug: learningCategories.slug, name: learningCategories.name, isActive: learningCategories.isActive }).from(learningCategories).orderBy(learningCategories.sortOrder, learningCategories.name)
  const chosenCategory = categories.find((category) => category.slug === kategori && category.isActive)
  const visibleCourses = chosenCategory ? courses.filter((course) => course.categoryId === chosenCategory.id) : courses
  return <div className="mx-auto max-w-[1400px] space-y-7 pb-8">
    <DashboardHero
      eyebrowIcon={<BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />}
      eyebrow="Kelas Persiapan Langkah Karier"
      title="Kelas Persiapan"
      description="Pelajari satu langkah, praktikkan, lalu lanjutkan sesuai ritmemu. Progres belajar tersimpan otomatis di akunmu."
      quote="Konsisten belajar sedikit demi sedikit membuatmu semakin siap!"
      illustration={{ src: '/images/illustrations/career-learning-soft.webp', alt: '', width: 960, height: 640 }}
    />
    {courses.length ? <section><h2 className="mb-4 text-xl font-bold text-[color:var(--hx-091b4a)]">Kelas tersedia</h2><div className="mb-5 flex flex-wrap gap-2"><Link href="/dashboard/kelas" className={`rounded-full px-4 py-2 text-sm font-semibold ${!chosenCategory ? 'bg-brand-600 text-white' : 'border border-[color:var(--hx-d5e3f6)] bg-white text-[color:var(--hx-405675)]'}`}>Semua</Link>{categories.filter((category) => category.isActive).map((category) => <Link key={category.id} href={`/dashboard/kelas?kategori=${category.slug}`} className={`rounded-full px-4 py-2 text-sm font-semibold ${chosenCategory?.id === category.id ? 'bg-brand-600 text-white' : 'border border-[color:var(--hx-d5e3f6)] bg-white text-[color:var(--hx-405675)]'}`}>{category.name}</Link>)}</div><div className="grid gap-4 md:grid-cols-2">
      {visibleCourses.map((course) => {
        const enrollment = enrollments.find((item) => item.courseId === course.id)
        const version = enrollment
          ? versions.find((item) => item.id === enrollment.courseVersionId)
          : versions.find((item) => item.courseId === course.id && item.status === 'published')
        if (!version) return null
        const courseMetadata = learningCourseMetadata(version.content, course)
        return <article key={course.id} className="rounded-2xl border border-[color:var(--hx-dce8f7)] bg-white p-6 shadow-[0_8px_28px_rgba(43,82,141,.04)]">
          <div className="flex items-start justify-between gap-4"><span className="flex h-12 w-12 items-center justify-center rounded-xl bg-[color:var(--hx-e9f2ff)] text-brand-600"><BookOpen className="h-6 w-6" /></span>{course.status === 'archived' && <span className="rounded-full bg-[color:var(--hx-f1f5fb)] px-3 py-1 text-xs font-semibold text-[color:var(--hx-607596)]">Tersimpan di akunmu</span>}</div>
          <p className="mt-4 text-xs font-bold uppercase tracking-wide text-brand-600">{categories.find((category) => category.id === courseMetadata.categoryId)?.name ?? 'Kelas'}</p><h3 className="mt-2 text-xl font-bold text-[color:var(--hx-091b4a)]">{courseMetadata.title}</h3><p className="mt-2 text-sm leading-6 text-[color:var(--hx-607596)]">{courseMetadata.summary}</p>
          <div className="mt-4 flex items-center gap-3 text-xs text-[color:var(--hx-607596)]"><span>{version.content.modules.length} modul</span>{enrollment && <span className="inline-flex items-center gap-1 text-[color:var(--hx-12845f)]"><CheckCircle2 className="h-3.5 w-3.5" />{enrollment.status === 'completed' ? 'Selesai' : 'Sedang dipelajari'}</span>}</div>
          <Link href={`/dashboard/kelas/${course.slug}`} className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-xl bg-brand-600 px-5 text-sm font-semibold text-white hover:bg-brand-700">{enrollment ? 'Lanjutkan belajar' : 'Lihat kelas'}<ArrowRight className="h-4 w-4" /></Link>
        </article>
      })}
    </div>{visibleCourses.length === 0 && <p className="rounded-2xl border border-[color:var(--hx-dce8f7)] bg-white p-8 text-center text-sm text-[color:var(--hx-607596)]">Belum ada kelas dalam kategori ini.</p>}</section> : <div className="rounded-2xl border border-[color:var(--hx-dce8f7)] bg-white p-8 text-center"><BookOpen className="mx-auto h-9 w-9 text-brand-600" /><h2 className="mt-4 text-xl font-bold">Kelas sedang disiapkan</h2><p className="mt-2 text-sm text-[color:var(--hx-607596)]">Materi pertama akan tampil di sini setelah diterbitkan.</p></div>}
  </div>
}
