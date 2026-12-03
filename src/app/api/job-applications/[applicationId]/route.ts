import { NextResponse } from 'next/server'
import { z } from 'zod'

import { getCurrentUser } from '@/features/auth/server'
import { updateJobApplicationSchema } from '@/features/job-applications/schemas/job-application.schema'
import {
  archiveJobApplication,
  updateJobApplication,
} from '@/features/job-applications/services/job-application.service'

const applicationIdSchema = z.string().uuid()

async function readIdentity(params: Promise<{ applicationId: string }>) {
  const user = await getCurrentUser()
  const { applicationId } = await params
  const parsedId = applicationIdSchema.safeParse(applicationId)

  if (!user) {
    return {
      response: NextResponse.json({ error: 'Anda harus login.' }, { status: 401 }),
    }
  }
  if (!parsedId.success) {
    return {
      response: NextResponse.json({ error: 'ID lamaran tidak valid.' }, { status: 400 }),
    }
  }

  return { user, applicationId: parsedId.data }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ applicationId: string }> },
) {
  const identity = await readIdentity(params)
  if ('response' in identity) return identity.response

  try {
    const parsed = updateJobApplicationSchema.safeParse(await request.json())

    if (!parsed.success || Object.keys(parsed.data).length === 0) {
      return NextResponse.json(
        { error: 'Tidak ada perubahan valid untuk disimpan.' },
        { status: 400 },
      )
    }

    const application = await updateJobApplication(
      identity.user.id,
      identity.applicationId,
      parsed.data,
    )

    if (!application) {
      return NextResponse.json({ error: 'Lamaran tidak ditemukan.' }, { status: 404 })
    }

    return NextResponse.json({ application })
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

    console.error('UPDATE_JOB_APPLICATION_FAILED', error)
    return NextResponse.json({ error: 'Gagal memperbarui lamaran.' }, { status: 500 })
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ applicationId: string }> },
) {
  const identity = await readIdentity(params)
  if ('response' in identity) return identity.response

  try {
    const application = await archiveJobApplication(
      identity.user.id,
      identity.applicationId,
    )

    if (!application) {
      return NextResponse.json({ error: 'Lamaran tidak ditemukan.' }, { status: 404 })
    }

    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error('ARCHIVE_JOB_APPLICATION_FAILED', error)
    return NextResponse.json({ error: 'Gagal mengarsipkan lamaran.' }, { status: 500 })
  }
}
