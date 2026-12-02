import { NextRequest, NextResponse } from 'next/server'

import { db } from '@/db'
import { getCurrentUser } from '@/features/auth/server'
import { dismissTodo } from '@/features/todos/services/todo.service'

export const runtime = 'nodejs'

function parseTodoId(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
}

export async function POST(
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

  const result = await dismissTodo(user.id, todoId, db)
  if (!result.ok) {
    if (result.reason === 'forbidden_manual') {
      return NextResponse.json(
        { error: 'Hanya tugas fokus pintar yang dapat ditandai sudah sesuai.' },
        { status: 403 },
      )
    }
    if (result.reason === 'not_open') {
      return NextResponse.json(
        { error: 'Tugas ini sudah tidak aktif.' },
        { status: 400 },
      )
    }
    return NextResponse.json({ error: 'Tugas tidak ditemukan.' }, { status: 404 })
  }

  return NextResponse.json({ ok: true })
}
