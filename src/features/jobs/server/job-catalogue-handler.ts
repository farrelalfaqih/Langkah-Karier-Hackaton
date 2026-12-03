import { z } from 'zod'
import { employmentTypeSchema, sourcePartSchema, workModeSchema } from '../contracts/ingest-v2'
import type { JobSearch } from '../services/job-catalogue.service'

const headers = { 'Cache-Control': 'private, no-store, max-age=0', 'X-Content-Type-Options': 'nosniff', Vary: 'Cookie' }
const query = z.strictObject({ page: z.coerce.number().int().min(1).max(1000).default(1), limit: z.coerce.number().int().min(1).max(50).default(24),
  q: z.string().trim().max(120).optional(), provider: sourcePartSchema.optional(), city: z.string().trim().min(1).max(160).optional(),
  workMode: workModeSchema.optional(), employmentType: employmentTypeSchema.optional(),
  category: z.enum(['administration', 'marketing', 'design', 'technology', 'finance', 'human_resources']).optional(),
  sort: z.enum(['newest', 'title']).optional() })

export function createJobCatalogueHandlers(deps: {
  getUser: () => Promise<{ id: string } | null>
  list: (input: JobSearch) => Promise<unknown>
  detail: (id: string) => Promise<unknown>
}) {
  const fail = (status: number, code: string, error: string) => Response.json({ code, error }, { status, headers })
  return {
    async GET(request: Request) {
      try {
        if (!await deps.getUser()) return fail(401, 'LOGIN_REQUIRED', 'Silakan masuk untuk melihat lowongan.')
        const parsed = query.safeParse(Object.fromEntries(new URL(request.url).searchParams))
        if (!parsed.success) return fail(400, 'INVALID_QUERY', 'Filter atau pagination tidak valid.')
        return Response.json(await deps.list(parsed.data), { headers })
      } catch {
        console.error('[jobs.catalogue] List operation failed.')
        return fail(503, 'CATALOGUE_UNAVAILABLE', 'Lowongan belum dapat dimuat. Coba lagi nanti.')
      }
    },
    async GET_DETAIL(_request: Request, context: { params: Promise<{ jobId: string }> }) {
      try {
        if (!await deps.getUser()) return fail(401, 'LOGIN_REQUIRED', 'Silakan masuk untuk melihat lowongan.')
        const id = z.uuid().safeParse((await context.params).jobId)
        if (!id.success) return fail(400, 'INVALID_JOB_ID', 'ID lowongan tidak valid.')
        const item = await deps.detail(id.data)
        if (!item) return fail(404, 'JOB_NOT_AVAILABLE', 'Lowongan tidak ditemukan atau sudah tidak aktif.')
        return Response.json({ job: item }, { headers })
      } catch {
        console.error('[jobs.catalogue] Detail operation failed.')
        return fail(503, 'CATALOGUE_UNAVAILABLE', 'Lowongan belum dapat dimuat. Coba lagi nanti.')
      }
    },
  }
}
