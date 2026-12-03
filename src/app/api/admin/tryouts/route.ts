import { desc } from 'drizzle-orm'
import { NextResponse } from 'next/server'

import { db } from '@/db'
import { tryoutExams } from '@/db/schema/tryouts'
import { getCurrentUser, isAdminEmail } from '@/features/auth/server'
import { createTryoutExam, TryoutAdminError } from '@/features/tryouts/admin.service'
import { TryoutExamInputSchema } from '@/features/tryouts/schema'
import { coerceRawSkdExamPayload } from '@/features/tryouts/skd-admin'

const MAX_BODY_BYTES = 2 * 1024 * 1024

function databaseCode(error: unknown) {
  const candidate = error instanceof Error && 'cause' in error ? error.cause : error
  return candidate && typeof candidate === 'object' && 'code' in candidate ? String(candidate.code) : null
}

async function authorize() {
  const user = await getCurrentUser()
  return user && isAdminEmail(user.email) ? user : null
}

export async function GET() {
  if (!await authorize()) return NextResponse.json({ error: 'Akses ditolak.' }, { status: 403 })
  const exams = await db.select().from(tryoutExams).orderBy(desc(tryoutExams.updatedAt)).limit(200)
  return NextResponse.json({ exams })
}

export async function POST(request: Request) {
  const user = await authorize()
  if (!user) return NextResponse.json({ error: 'Akses ditolak.' }, { status: 403 })
  const length = Number(request.headers.get('content-length') ?? 0)
  if (length > MAX_BODY_BYTES) return NextResponse.json({ error: 'Data tryout terlalu besar.' }, { status: 413 })
  const rawBody = await request.json().catch(() => null)
  const parsed = TryoutExamInputSchema.safeParse(coerceRawSkdExamPayload(rawBody))
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Data tryout tidak valid.' }, { status: 400 })
  try {
    const exam = await createTryoutExam(parsed.data, user.id)
    return NextResponse.json({ exam }, { status: 201 })
  } catch (error) {
    if (error instanceof TryoutAdminError) return NextResponse.json({ error: error.message }, { status: 400 })
    if (databaseCode(error) === '23505') return NextResponse.json({ error: 'Slug tryout sudah digunakan.' }, { status: 409 })
    console.error('[admin/tryouts] create failed', error)
    return NextResponse.json({ error: 'Tryout gagal dibuat.' }, { status: 500 })
  }
}
