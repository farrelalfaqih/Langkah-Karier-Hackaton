import { NextResponse } from 'next/server'

import { db } from '@/db'
import { getCurrentUser, isAdminEmail } from '@/features/auth/server'
import { createLearningCourseDraft, ensureActiveCourseCategory } from '@/features/learning/course-draft.service'
import { courseFormSchema } from '@/features/learning/validation'

export async function POST(request: Request) {
  const user = await getCurrentUser()
  if (!user || !isAdminEmail(user.email)) return NextResponse.json({ error: 'Akses ditolak.' }, { status: 403 })
  const input = courseFormSchema.safeParse(await request.json().catch(() => null))
  if (!input.success) return NextResponse.json({ error: input.error.issues[0]?.message ?? 'Data kelas tidak valid.' }, { status: 400 })
  if (!(await ensureActiveCourseCategory(db, input.data.categoryId))) {
    return NextResponse.json({ error: 'Pilih kategori kelas yang tersedia.' }, { status: 400 })
  }
  try {
    const course = await db.transaction(async (tx) => createLearningCourseDraft(tx, {
      metadata: {
        slug: input.data.slug,
        title: input.data.title,
        summary: input.data.summary,
        categoryId: input.data.categoryId,
        targetAudience: input.data.targetAudience,
        level: input.data.level,
        styleNotes: input.data.styleNotes,
      },
      content: input.data.content,
      createdBy: user.id,
    }))
    return NextResponse.json({ course }, { status: 201 })
  } catch (error) {
    const message = error instanceof Error && error.message.includes('learning_courses_slug_unique') ? 'Alamat kelas sudah digunakan.' : 'Kelas gagal dibuat.'
    return NextResponse.json({ error: message }, { status: message === 'Kelas gagal dibuat.' ? 500 : 400 })
  }
}
