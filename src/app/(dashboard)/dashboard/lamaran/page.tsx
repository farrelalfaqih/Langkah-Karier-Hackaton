import { requireUser } from '@/features/auth/server'
import { JobApplicationTracker } from '@/features/job-applications/components/JobApplicationTracker'
import {
  listJobApplications,
  listUserResumeDocuments,
} from '@/features/job-applications/services/job-application.service'
import type {
  JobApplicationItem,
  ResumeDocumentItem,
} from '@/features/job-applications/types'

export const dynamic = 'force-dynamic'

export default async function JobApplicationsPage() {
  const user = await requireUser('/dashboard/lamaran')

  const [applicationRows, documentRows] = await Promise.all([
    listJobApplications(user.id),
    listUserResumeDocuments(user.id),
  ])

  const applications: JobApplicationItem[] = applicationRows.map(
    (item) => ({
      id: item.id,
      resumeDocumentId: item.resumeDocumentId,
      companyName: item.companyName,
      roleTitle: item.roleTitle,
      roleDescription: item.roleDescription,
      jobUrl: item.jobUrl,
      source: item.source,
      appliedAt: item.appliedAt?.toISOString() ?? null,
      stage: item.stage as JobApplicationItem['stage'],
      outcome: item.outcome as JobApplicationItem['outcome'],
      notes: item.notes,
      createdAt: item.createdAt.toISOString(),
      updatedAt: item.updatedAt.toISOString(),
    }),
  )

  const resumeDocuments: ResumeDocumentItem[] = documentRows.map(
    (item) => ({
      id: item.id,
      filename: item.filename,
      title: item.title,
      versionNumber: item.versionNumber,
    }),
  )

  return (
    <JobApplicationTracker
      initialApplications={applications}
      resumeDocuments={resumeDocuments}
    />
  )
}
