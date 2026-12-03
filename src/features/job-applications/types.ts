import type {
  ApplicationOutcome,
  ApplicationStage,
} from '@/features/job-applications/schemas/job-application.schema'

export interface JobApplicationItem {
  id: string
  resumeDocumentId: string | null
  companyName: string
  roleTitle: string
  roleDescription: string | null
  jobUrl: string | null
  source: string | null
  appliedAt: string | null
  stage: ApplicationStage
  outcome: ApplicationOutcome
  notes: string | null
  createdAt: string
  updatedAt: string
}

export interface ResumeDocumentItem {
  id: string
  filename: string | null
  title: string
  versionNumber: number
}
