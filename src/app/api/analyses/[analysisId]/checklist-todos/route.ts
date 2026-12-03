import { NextRequest, NextResponse } from 'next/server'
import { and, eq, isNull } from 'drizzle-orm'
import { z } from 'zod'

import { db } from '@/db'
import { analyses } from '@/db/schema/analyses'
import { getCurrentUser } from '@/features/auth/server'
import {
  getAnalysisChecklistTodos,
  syncOrToggleAnalysisChecklistTodo,
} from '@/features/todos/services/todo.service'

export const runtime = 'nodejs'

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const ChecklistTodoActionSchema = z.discriminatedUnion('mode', [
  z.object({
    mode: z.literal('sync_all'),
    pin: z.boolean().optional().default(true),
  }),
  z.object({
    mode: z.literal('toggle_item'),
    itemKey: z.string().min(2).max(80),
    done: z.boolean(),
  }),
])

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ analysisId: string }> },
) {
  const user = await getCurrentUser()
  if (!user) {
    return NextResponse.json({ error: 'Silakan masuk terlebih dahulu.' }, { status: 401 })
  }

  const { analysisId } = await params
  if (!UUID_REGEX.test(analysisId)) {
    return NextResponse.json({ error: 'ID analisis tidak valid.' }, { status: 400 })
  }

  const [owned] = await db
    .select({ id: analyses.id })
    .from(analyses)
    .where(and(
      eq(analyses.id, analysisId),
      eq(analyses.userId, user.id),
      isNull(analyses.deletedAt),
    ))
    .limit(1)

  if (!owned) {
    return NextResponse.json({ error: 'Analisis tidak ditemukan.' }, { status: 404 })
  }

  const state = await getAnalysisChecklistTodos(user.id, analysisId, db)
  return NextResponse.json(state)
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ analysisId: string }> },
) {
  const user = await getCurrentUser()
  if (!user) {
    return NextResponse.json({ error: 'Silakan masuk terlebih dahulu.' }, { status: 401 })
  }

  const { analysisId } = await params
  if (!UUID_REGEX.test(analysisId)) {
    return NextResponse.json({ error: 'ID analisis tidak valid.' }, { status: 400 })
  }

  const body = await request.json().catch(() => null)
  const parsed = ChecklistTodoActionSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Permintaan tidak valid.' },
      { status: 400 },
    )
  }

  const result = await syncOrToggleAnalysisChecklistTodo(
    user.id,
    parsed.data.mode === 'sync_all'
      ? { analysisId, mode: 'sync_all', pin: parsed.data.pin }
      : { analysisId, mode: 'toggle_item', itemKey: parsed.data.itemKey, done: parsed.data.done },
    db,
  )

  if (!result.ok) {
    if (result.reason === 'not_found') {
      return NextResponse.json({ error: 'Analisis tidak ditemukan.' }, { status: 404 })
    }
    if (result.reason === 'not_v5') {
      return NextResponse.json({ error: 'Fitur ini hanya tersedia untuk laporan V5.1.' }, { status: 400 })
    }
    return NextResponse.json({ error: 'Item checklist tidak ditemukan.' }, { status: 404 })
  }

  return NextResponse.json({
    items: result.items,
    isSyncedAny: result.isSyncedAny,
  })
}
