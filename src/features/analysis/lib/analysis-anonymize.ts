/**
 * Satu konstanta bersama untuk field anonimisasi analisis (in-place).
 *
 * Dipakai oleh tiga jalur penghapusan/anonimisasi agar selalu konsisten:
 * 1. DELETE manual oleh pengguna (`softDeleteAnalysis`)
 * 2. Job purge retensi analisis gagal/lama (`purgeExpiredAnalyses`)
 * 3. Penghapusan akun pengguna (`deleteUserAccount`)
 *
 * Kolom ledger/metadata non-PII (`target_role`, `career_level`, `status`,
 * `created_at`, `completed_at`, `cv_file_purged_at`) sengaja dipertahankan
 * agar baris-shell tetap valid untuk FK `analysis_credit_usages`.
 */
export const ANALYSIS_ANONYMIZED_FIELDS = {
  ipAddress: null,
  candidateName: null,
  jobDescription: null,
  cvFilename: null,
  cvStoragePath: null,
  cvText: null,
  pipelineState: null,
  result: null,
  errorMessage: null,
  sharePlatform: null,
  shareUrl: null,
  shareProofPath: null,
  shareStatus: 'not_required' as const,
  shareSubmittedAt: null,
  shareReviewedAt: null,
  shareReviewedBy: null,
  shareRejectionReason: null,
  shareApprovedAt: null,
} as const
