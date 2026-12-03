import { NextResponse } from 'next/server'

import { getCurrentUser } from '@/features/auth/server'
import { createJobApplicationSchema } from '@/features/job-applications/schemas/job-application.schema'
import {
  createJobApplication,
  listJobApplications,
} from '@/features/job-applications/services/job-application.service'

export async function GET() {
  const user = await getCurrentUser()

  if (!user) {
    return NextResponse.json({ error: 'Anda harus login.' }, { status: 401 })
  }

  const applications = await listJobApplications(user.id)
  return NextResponse.json({ applications })
}

export async function POST(request: Request) {
  const user = await getCurrentUser()

  if (!user) {
    return NextResponse.json({ error: 'Anda harus login.' }, { status: 401 })
  }

  try {
    const parsed = createJobApplicationSchema.safeParse(await request.json())

    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Data lamaran belum lengkap atau tidak valid.', details: parsed.error.flatten() },
        { status: 400 },
      )
    }

    const application = await createJobApplication(user.id, parsed.data)
    return NextResponse.json({ application }, { status: 201 })
  } catch (error) {
    if (error instanceof Error && error.message === 'RESUME_DOCUMENT_NOT_FOUND') {
      return NextResponse.json({ error: 'Dokumen CV tidak ditemukan.' }, { status: 400 })
    }
    if (error instanceof Error && error.message === 'NEXT_ACTION_REQUIRED') {
      return NextResponse.json(
        { error: 'Isi langkah berikutnya sebelum menambahkan tenggat.' },
        { status: 400 },
      )
    }

    console.error('CREATE_JOB_APPLICATION_FAILED', error)
    return NextResponse.json({ error: 'Gagal menambahkan lamaran.' }, { status: 500 })
  }
}
