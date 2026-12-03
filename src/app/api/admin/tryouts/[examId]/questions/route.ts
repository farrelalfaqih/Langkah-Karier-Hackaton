import { NextResponse } from 'next/server'
import { z } from 'zod'

import { requireAdminApi } from '@/features/auth/server'
import { saveTryoutQuestion, TryoutAdminError } from '@/features/tryouts/admin.service'
import { TryoutQuestionSaveSchema } from '@/features/tryouts/schema'

export async function POST(request: Request, context: { params: Promise<{ examId: string }> }) {
  const auth = await requireAdminApi()
  if (!auth.ok) return auth.response
  const { examId } = await context.params
  if (!z.uuid().safeParse(examId).success) {
    return NextResponse.json({ error: 'ID tryout tidak valid.' }, { status: 400 })
  }
  if (Number(request.headers.get('content-length') ?? 0) > 25_000) {
    return NextResponse.json({ error: 'Data soal terlalu besar.' }, { status: 413 })
  }
  const parsed = TryoutQuestionSaveSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Data soal tidak valid.' }, { status: 400 })
  try {
    const exam = await saveTryoutQuestion(examId, parsed.data)
    return NextResponse.json({ exam })
  } catch (error) {
    if (error instanceof TryoutAdminError) {
      return NextResponse.json({ error: error.message }, { status: error.code === 'EXAM_NOT_FOUND' ? 404 : 400 })
    }
    console.error('[admin/tryouts/questions] save failed', error)
    return NextResponse.json({ error: 'Soal gagal disimpan. Coba lagi.' }, { status: 500 })
  }
}
