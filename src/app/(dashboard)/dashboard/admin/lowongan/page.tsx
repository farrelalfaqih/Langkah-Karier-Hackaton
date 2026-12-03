import type { Metadata } from 'next'
import { and, desc, eq } from 'drizzle-orm'

import { CareerBanner } from '@/components/ui/career-banner'
import { db } from '@/db'
import { jobs, jobSources } from '@/db/schema/jobs'
import { ManualJobsAdminPanel, type AdminManualJob } from '@/features/admin/components/ManualJobsAdminPanel'
import { requireAdmin } from '@/features/auth/server'
import { MANUAL_JOB_NAMESPACE, MANUAL_JOB_PROVIDER, type ManualJobPayload } from '@/features/jobs/admin'

export const metadata: Metadata = {
  title: 'Kelola Lowongan — Langkah Karier',
  robots: { index: false, follow: false },
}

export default async function ManualJobsAdminPage() {
  await requireAdmin()
  const rows = await db.select({
    id: jobs.id,
    payload: jobs.payload,
    status: jobSources.status,
    expiresAt: jobSources.expiresAt,
    updatedAt: jobs.updatedAt,
    descriptionImagePath: jobs.descriptionImagePath,
    descriptionImageAlt: jobs.descriptionImageAlt,
  }).from(jobs).innerJoin(jobSources, eq(jobSources.jobId, jobs.id)).where(and(
    eq(jobSources.provider, MANUAL_JOB_PROVIDER),
    eq(jobSources.namespace, MANUAL_JOB_NAMESPACE),
  )).orderBy(desc(jobs.updatedAt)).limit(300)

  const serialized: AdminManualJob[] = rows.map((row) => {
    const payload: ManualJobPayload = 'applicationEmail' in row.payload
      ? row.payload
      : { ...row.payload, applicationEmail: null }
    return {
      id: row.id,
      payload,
      status: row.status === 'active' ? 'active' : 'closed',
      expiresAt: row.expiresAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
      hasDescriptionImage: Boolean(row.descriptionImagePath),
      descriptionImageAlt: row.descriptionImageAlt,
    }
  })

  return (
    <div className="mx-auto max-w-[1440px] space-y-6">
      <CareerBanner
        kind="admin"
        title="Kelola Lowongan"
        description="Tambahkan lowongan terverifikasi secara manual, sertakan gambar pendukung, atur masa tayang, lalu publikasikan ke katalog yang sama dengan hasil crawler."
      />
      <ManualJobsAdminPanel initialJobs={serialized} />
    </div>
  )
}

