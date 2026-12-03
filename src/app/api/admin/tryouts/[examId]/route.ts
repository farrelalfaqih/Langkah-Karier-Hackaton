import { eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { z } from 'zod'

import { db } from '@/db'
import { tryoutExams } from '@/db/schema/tryouts'
import { requireAdminApi } from '@/features/auth/server'
import { TryoutAdminError, updateTryoutExam } from '@/features/tryouts/admin.service'
import { TryoutExamInputSchema } from '@/features/tryouts/schema'
import { coerceRawSkdExamPayload } from '@/features/tryouts/skd-admin'

function databaseCode(error: unknown) {
  const candidate = error instanceof Error && 'cause' in error ? error.cause : error
  return candidate && typeof candidate === 'object' && 'code' in candidate ? String(candidate.code) : null
}

export async function PATCH(request: Request, context: { params: Promise<{ examId: string }> }) {
  const auth = await requireAdminApi()
  if (!auth.ok) return auth.response
  const { examId } = await context.params
  if (!z.uuid().safeParse(examId).success) {
    return NextResponse.json({ error: 'ID tryout tidak valid.' }, { status: 400 })
  }
  const rawBody = await request.json().catch(() => null)
  const parsed = TryoutExamInputSchema.safeParse(coerceRawSkdExamPayload(rawBody))
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Data tryout tidak valid.' }, { status: 400 })
  try {
    const exam = await updateTryoutExam(examId, parsed.data)
    return NextResponse.json({ exam })
  } catch (error) {
    if (error instanceof TryoutAdminError) {
      const status = error.code === 'EXAM_NOT_FOUND'
        ? 404
        : error.code === 'SIMULATION_LOCKED'
          ? 409
          : 400
      return NextResponse.json({ error: error.message }, { status })
    }
    if (databaseCode(error) === '23505') return NextResponse.json({ error: 'Slug tryout sudah digunakan.' }, { status: 409 })
    console.error('[admin/tryouts] update failed', error)
    return NextResponse.json({ error: 'Perubahan tryout gagal disimpan.' }, { status: 500 })
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ examId: string }> }) {
  const auth = await requireAdminApi()
  if (!auth.ok) return auth.response
  const { examId } = await context.params
  if (!z.uuid().safeParse(examId).success) {
    return NextResponse.json({ error: 'ID tryout tidak valid.' }, { status: 400 })
  }
  const [exam] = await db.delete(tryoutExams).where(eq(tryoutExams.id, examId)).returning({ id: tryoutExams.id })
  return exam ? NextResponse.json({ success: true }) : NextResponse.json({ error: 'Tryout tidak ditemukan.' }, { status: 404 })
}
