import { NextRequest, NextResponse } from 'next/server'

import { db } from '@/db'
import { getCurrentUser } from '@/features/auth/server'
import { UpdateTodoSchema } from '@/features/todos/schemas/todo.schema'
import { deleteTodo, updateTodo } from '@/features/todos/services/todo.service'

export const runtime = 'nodejs'

function parseTodoId(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ todoId: string }> },
) {
  const user = await getCurrentUser()

  if (!user) {
    return NextResponse.json({ error: 'Silakan masuk terlebih dahulu.' }, { status: 401 })
  }

  const { todoId } = await params
  if (!parseTodoId(todoId)) {
    return NextResponse.json({ error: 'Tugas tidak valid.' }, { status: 400 })
  }

  const body = await request.json().catch(() => null)
  const parsed = UpdateTodoSchema.safeParse(body)

  if (!parsed.success) {
    return NextResponse.json({ error: 'Data tidak valid.' }, { status: 400 })
  }

  const result = await updateTodo(user.id, todoId, {
    done: parsed.data.done,
    title: parsed.data.title,
    dueAt: parsed.data.dueDate,
    priority: parsed.data.priority,
  }, db)

  if (!result.ok) {
    if (result.reason === 'forbidden_smart_todo') {
      return NextResponse.json(
        { error: 'Tugas pintar diselesaikan otomatis lewat aksi di fitur terkait atau disembunyikan lewat Lewati.' },
        { status: 403 },
      )
    }
    return NextResponse.json({ error: 'Tugas tidak ditemukan.' }, { status: 404 })
  }

  return NextResponse.json({ ok: true })
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ todoId: string }> },
) {
  const user = await getCurrentUser()

  if (!user) {
    return NextResponse.json({ error: 'Silakan masuk terlebih dahulu.' }, { status: 401 })
  }

  const { todoId } = await params
  if (!parseTodoId(todoId)) {
    return NextResponse.json({ error: 'Tugas tidak valid.' }, { status: 400 })
  }

  const result = await deleteTodo(user.id, todoId, db)
  if (!result.ok) {
    if (result.reason === 'forbidden_smart_todo') {
      return NextResponse.json(
        { error: 'Hanya catatan pribadi manual yang bisa dihapus.' },
        { status: 403 },
      )
    }
    return NextResponse.json({ error: 'Tugas tidak ditemukan.' }, { status: 404 })
  }

  return NextResponse.json({ ok: true })
}
