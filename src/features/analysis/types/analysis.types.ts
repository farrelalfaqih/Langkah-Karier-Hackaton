import type { GlobalCvAnalysisV52 } from '../schemas/analysis-v5-2.schema'

export type CareerLevel = 'internship' | 'fresh_graduate' | 'junior' | 'mid_level' | 'senior'
export type AnalysisStatus = 'awaiting_share' | 'queued' | 'processing' | 'completed' | 'failed' | 'cancelled'
export type AccessMethod = 'share' | 'credit'
export type ShareStatus = 'not_required' | 'awaiting_proof' | 'pending_review' | 'approved' | 'rejected'

export type AnalysisResult = GlobalCvAnalysisV52

export interface AnalysisRow {
  id: string
  created_at: string
  updated_at: string
  user_id: string
  candidate_name: string | null
  target_role: string
  career_level: CareerLevel
  job_description: string | null
  cv_filename: string | null
  cv_storage_path: string | null
  cv_file_purged_at?: string | null
  status: AnalysisStatus
  pipeline_state?: unknown
  result: AnalysisResult | null
  error_message: string | null
  access_method: AccessMethod
  ip_address: string | null
  rubric_version?: string | null
  share_platform: string | null
  share_url: string | null
  share_proof_path: string | null
  share_status: ShareStatus | null
  share_submitted_at: string | null
  share_reviewed_at: string | null
  share_reviewed_by: string | null
  share_rejection_reason: string | null
  share_approved_at: string | null
  credit_usage_status?: 'reserved' | 'completed' | 'released' | null
  credit_quantity?: number | null
}
