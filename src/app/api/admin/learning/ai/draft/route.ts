import { handleAdminCreateAiDraftRequest } from '@/features/learning/ai/admin-ai.handlers'

export const runtime = 'nodejs'
export const maxDuration = 300

export async function POST(request: Request) {
  return handleAdminCreateAiDraftRequest(request)
}
