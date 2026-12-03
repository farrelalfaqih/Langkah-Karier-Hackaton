import { eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { z } from 'zod'

import { db } from '@/db'
import { jobs, jobSources } from '@/db/schema/jobs'
import { getCurrentUser, isAdminEmail } from '@/features/auth/server'
import { readJobImage } from '@/features/jobs/services/job-image.storage'

export const runtime = 'nodejs'

export async function GET(_request: Request, context: { params: Promise<{ jobId: string }> }) {
  const { jobId } = await context.params
  if (!z.uuid().safeParse(jobId).success) return NextResponse.json({ error: 'Gambar tidak ditemukan.' }, { status: 404 })

  const [item] = await db.select({
    imagePath: jobs.descriptionImagePath,
    imageMime: jobs.descriptionImageMime,
    updatedAt: jobs.updatedAt,
    isPublic: jobSources.status,
    expiresAt: jobSources.expiresAt,
  }).from(jobs).innerJoin(jobSources, eq(jobSources.jobId, jobs.id)).where(eq(jobs.id, jobId)).limit(1)

  if (!item?.imagePath || !item.imageMime) return NextResponse.json({ error: 'Gambar tidak ditemukan.' }, { status: 404 })
  const visible = item.isPublic === 'active' && item.expiresAt.getTime() > Date.now()
  if (!visible) {
    const user = await getCurrentUser()
    if (!user || !isAdminEmail(user.email)) return NextResponse.json({ error: 'Gambar tidak ditemukan.' }, { status: 404 })
  }

  try {
    const { data, mime } = await readJobImage(item.imagePath)
    if (mime !== item.imageMime) return NextResponse.json({ error: 'Gambar tidak ditemukan.' }, { status: 404 })
    return new NextResponse(data, { headers: {
      'Content-Type': mime,
      'Cache-Control': visible ? 'public, max-age=3600, stale-while-revalidate=86400' : 'private, no-store',
      'Last-Modified': item.updatedAt.toUTCString(),
      'X-Content-Type-Options': 'nosniff',
    } })
  } catch {
    return NextResponse.json({ error: 'Gambar tidak ditemukan.' }, { status: 404 })
  }
}
