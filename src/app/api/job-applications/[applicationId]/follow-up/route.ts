import { NextResponse } from 'next/server'
import { z } from 'zod'

import { getCurrentUser } from '@/features/auth/server'
import { recordJobApplicationFollowUp } from '@/features/job-applications/services/job-application.service'

export const runtime = 'nodejs'

const applicationIdSchema = z.string().uuid()
const followUpBodySchema = z.object({
  note: z.string().trim().max(500).optional(),
})

export async function POST(
  request: Request,
  { params }: { params: Promise<{ applicationId: string }> },
) {
  const user = await getCurrentUser()
  if (!user) {
    return NextResponse.json({ error: 'Anda harus login.' }, { status: 401 })
  }

  const { applicationId } = await params
  const parsedId = applicationIdSchema.safeParse(applicationId)
  if (!parsedId.success) {
    return NextResponse.json({ error: 'ID lamaran tidak valid.' }, { status: 400 })
  }

  const rawBody = await request.json().catch(() => ({}))
  const parsedBody = followUpBodySchema.safeParse(rawBody ?? {})
  if (!parsedBody.success) {
    return NextResponse.json({ error: 'Catatan follow-up tidak valid.' }, { status: 400 })
  }

  try {
    const application = await recordJobApplicationFollowUp(
      user.id,
      parsedId.data,
      parsedBody.data.note,
    )
    if (!application) {
      return NextResponse.json({ error: 'Lamaran tidak ditemukan.' }, { status: 404 })
    }

    return NextResponse.json({ application })
  } catch (error) {
    console.error('FOLLOW_UP_JOB_APPLICATION_FAILED', error)
    return NextResponse.json({ error: 'Gagal mencatat follow-up.' }, { status: 500 })
  }
}
