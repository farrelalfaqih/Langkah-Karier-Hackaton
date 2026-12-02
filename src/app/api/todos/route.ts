import { NextRequest, NextResponse } from 'next/server'

import { db } from '@/db'
import { getCurrentUser } from '@/features/auth/server'
import {
  CreateFeatureTargetSchema,
  CreateManualTodoSchema,
} from '@/features/todos/schemas/todo.schema'
import {
  addFeatureTargetTodo,
  addManualTodo,
  getFocusDashboardOverview,
} from '@/features/todos/services/todo.service'

export const runtime = 'nodejs'

export async function GET(request: NextRequest) {
  const user = await getCurrentUser()

  if (!user) {
    return NextResponse.json({ error: 'Silakan masuk terlebih dahulu.' }, { status: 401 })
  }

  const forceSync = request.nextUrl.searchParams.get('refresh') === '1'
  const overview = await getFocusDashboardOverview(user.id, db, { forceSync })

  return NextResponse.json(overview)
}

export async function POST(request: NextRequest) {
  const user = await getCurrentUser()

  if (!user) {
    return NextResponse.json({ error: 'Silakan masuk terlebih dahulu.' }, { status: 401 })
  }

  let body: Record<string, unknown> | null = null
  try {
    const raw = await request.json()
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return NextResponse.json({ error: 'Data tugas tidak valid.' }, { status: 400 })
    }
    body = raw as Record<string, unknown>
  } catch {
    return NextResponse.json({ error: 'Format body JSON tidak valid.' }, { status: 400 })
  }

  if (body.mode === 'feature') {
    const parsedFeature = CreateFeatureTargetSchema.safeParse(body)
    if (!parsedFeature.success) {
      return NextResponse.json(
        { error: parsedFeature.error.issues[0]?.message ?? 'Target fitur tidak valid.' },
        { status: 400 },
      )
    }

    const result = await addFeatureTargetTodo(user.id, {
      action: parsedFeature.data.action,
      targetId: parsedFeature.data.targetId ?? null,
      priority: parsedFeature.data.priority,
    }, db)

    if (!result.ok) {
      return NextResponse.json(
        { error: 'Target fitur tidak ditemukan atau belum tersedia.' },
        { status: 400 },
      )
    }

    return NextResponse.json(
      { todoId: result.todoId, alreadyExists: Boolean(result.alreadyExists) },
      { status: result.alreadyExists ? 200 : 201 },
    )
  }

  const parsed = CreateManualTodoSchema.safeParse(body)

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Tugas tidak valid.' },
      { status: 400 },
    )
  }

  const todoId = await addManualTodo(user.id, parsed.data.title, {
    dueAt: parsed.data.dueDate ?? null,
    priority: parsed.data.priority,
  }, db)

  if (!todoId) {
    return NextResponse.json({ error: 'Tugas belum berhasil ditambahkan.' }, { status: 500 })
  }

  return NextResponse.json({ todoId }, { status: 201 })
}
