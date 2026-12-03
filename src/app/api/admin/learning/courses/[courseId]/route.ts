import { and, desc, eq, inArray } from 'drizzle-orm'
import { NextResponse } from 'next/server'

import { db } from '@/db'
import { learningCategories, learningCourses, learningCourseVersions, learningMedia } from '@/db/schema/learning'
import { getCurrentUser, isAdminEmail } from '@/features/auth/server'
import { courseFormSchema, getPublicationError, versionedLearningContent } from '@/features/learning/validation'

export async function PUT(request: Request, { params }: { params: Promise<{ courseId: string }> }) {
  const user = await getCurrentUser()
  if (!user || !isAdminEmail(user.email)) return NextResponse.json({ error: 'Akses ditolak.' }, { status: 403 })
  const { courseId } = await params
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(courseId)) return NextResponse.json({ error: 'ID kelas tidak valid.' }, { status: 400 })
  const body = await request.json().catch(() => null)
  const action = body?.action
  if (action === 'archive') {
    const [updated] = await db.update(learningCourses).set({ status: 'archived', updatedAt: new Date() }).where(eq(learningCourses.id, courseId)).returning({ id: learningCourses.id })
    return updated ? NextResponse.json({ ok: true }) : NextResponse.json({ error: 'Kelas tidak ditemukan.' }, { status: 404 })
  }
  if (action !== 'save' && action !== 'publish') return NextResponse.json({ error: 'Aksi tidak dikenal.' }, { status: 400 })
  const input = courseFormSchema.safeParse(body)
  if (!input.success) return NextResponse.json({ error: input.error.issues[0]?.message ?? 'Data kelas tidak valid.' }, { status: 400 })
  if (action === 'publish' && !input.data.categoryId) return NextResponse.json({ error: 'Pilih kategori sebelum menerbitkan kelas.' }, { status: 400 })
  if (input.data.categoryId) {
    const [category] = await db.select({ isActive: learningCategories.isActive }).from(learningCategories).where(eq(learningCategories.id, input.data.categoryId)).limit(1)
    if (!category?.isActive) return NextResponse.json({ error: 'Pilih kategori kelas yang tersedia.' }, { status: 400 })
  }
  if (action === 'publish') {
    const error = getPublicationError(input.data.content)
    if (error) return NextResponse.json({ error }, { status: 400 })
    const imageIds = [...new Set(input.data.content.modules.flatMap((module) => module.lessons.flatMap((lesson) => lesson.blocks.filter((block) => block.type === 'image').map((block) => block.imageId))))]
    if (imageIds.length) {
      const found = await db.select({ id: learningMedia.id }).from(learningMedia).where(inArray(learningMedia.id, imageIds))
      if (found.length !== imageIds.length) return NextResponse.json({ error: 'Ada gambar materi yang belum berhasil diunggah.' }, { status: 400 })
    }
  }
  try {
    const result = await db.transaction(async (tx) => {
      const [course] = await tx.select({ id: learningCourses.id, slug: learningCourses.slug, status: learningCourses.status }).from(learningCourses).where(eq(learningCourses.id, courseId)).limit(1)
      if (!course) return null
      if (course.status !== 'draft' && course.slug !== input.data.slug) return { error: 'Alamat kelas yang sudah diterbitkan tidak dapat diubah.' }
      if (course.status === 'published' && !input.data.categoryId) return { error: 'Kelas yang sudah terbit harus tetap memiliki kategori.' }
      const [draft] = await tx.select().from(learningCourseVersions).where(and(eq(learningCourseVersions.courseId, courseId), eq(learningCourseVersions.status, 'draft'))).limit(1)
      const [latest] = await tx.select({ versionNumber: learningCourseVersions.versionNumber }).from(learningCourseVersions).where(eq(learningCourseVersions.courseId, courseId)).orderBy(desc(learningCourseVersions.versionNumber)).limit(1)
      const now = new Date()
      const versionContent = versionedLearningContent(input.data.content, input.data)
      let versionId = draft?.id
      if (versionId) {
        await tx.update(learningCourseVersions).set({ content: versionContent, status: action === 'publish' ? 'published' : 'draft', publishedAt: action === 'publish' ? now : null, updatedAt: now }).where(eq(learningCourseVersions.id, versionId))
      } else {
        const [created] = await tx.insert(learningCourseVersions).values({ courseId, versionNumber: (latest?.versionNumber ?? 0) + 1, content: versionContent, status: action === 'publish' ? 'published' : 'draft', publishedAt: action === 'publish' ? now : null }).returning({ id: learningCourseVersions.id })
        versionId = created.id
      }
      if (action === 'publish' || course.status === 'draft') {
        await tx.update(learningCourses).set({ slug: input.data.slug, title: input.data.title, summary: input.data.summary, categoryId: input.data.categoryId, status: action === 'publish' ? 'published' : undefined, updatedAt: now }).where(eq(learningCourses.id, courseId))
      }
      return { versionId }
    })
    if (result && 'error' in result) return NextResponse.json({ error: result.error }, { status: 400 })
    return result ? NextResponse.json({ ok: true, ...result }) : NextResponse.json({ error: 'Kelas tidak ditemukan.' }, { status: 404 })
  } catch (error) {
    const message = error instanceof Error && error.message.includes('learning_courses_slug_unique') ? 'Alamat kelas sudah digunakan.' : 'Perubahan kelas gagal disimpan.'
    return NextResponse.json({ error: message }, { status: message === 'Perubahan kelas gagal disimpan.' ? 500 : 400 })
  }
}
