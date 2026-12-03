import { NextResponse } from 'next/server'
import { z } from 'zod'

import { handleAdminGenerateModuleRequest } from '@/features/learning/ai/admin-ai.handlers'

export const runtime = 'nodejs'
export const maxDuration = 300

export async function POST(
  request: Request,
  { params }: { params: Promise<{ courseId: string; moduleId: string }> },
) {
  const resolved = await params
  if (!z.uuid().safeParse(resolved.courseId).success || !z.uuid().safeParse(resolved.moduleId).success) {
    return NextResponse.json({ error: 'Parameter kelas atau modul tidak valid.' }, { status: 400 })
  }
  return handleAdminGenerateModuleRequest(request, resolved)
}
