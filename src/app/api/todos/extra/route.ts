import { NextResponse } from 'next/server'

import { db } from '@/db'
import { getCurrentUser } from '@/features/auth/server'
import { pickExtraFocusTodo } from '@/features/todos/services/todo.service'

export const runtime = 'nodejs'

export async function POST() {
  const user = await getCurrentUser()
  if (!user) {
    return NextResponse.json({ error: 'Silakan masuk terlebih dahulu.' }, { status: 401 })
  }

  const picked = await pickExtraFocusTodo(user.id, db)
  if (!picked) {
    return NextResponse.json({ error: 'Belum ada tugas fokus tambahan saat ini.' }, { status: 404 })
  }

  return NextResponse.json({ item: picked })
}
