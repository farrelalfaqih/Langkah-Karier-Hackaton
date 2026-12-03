import { z } from 'zod'

const responseHeaders = {
  'Cache-Control': 'private, no-store, max-age=0',
  'X-Content-Type-Options': 'nosniff',
}

interface SavedJobHandlerDependencies {
  getUser: () => Promise<{ id: string } | null>
  save: (userId: string, jobId: string) => Promise<boolean>
  remove: (userId: string, jobId: string) => Promise<void>
}

export function createSavedJobHandlers(deps: SavedJobHandlerDependencies) {
  async function authenticate(
    context: { params: Promise<{ jobId: string }> },
  ): Promise<
    | { ok: false; response: Response }
    | { ok: true; user: { id: string }; jobId: string }
  > {
    const user = await deps.getUser()
    if (!user) {
      return {
        ok: false,
        response: Response.json(
          { error: 'Silakan masuk untuk menyimpan lowongan.' },
          { status: 401, headers: responseHeaders },
        ),
      }
    }

    const parsed = z.uuid().safeParse((await context.params).jobId)
    if (!parsed.success) {
      return {
        ok: false,
        response: Response.json(
          { error: 'ID lowongan tidak valid.' },
          { status: 400, headers: responseHeaders },
        ),
      }
    }

    return { ok: true, user, jobId: parsed.data }
  }

  return {
    async POST(
      _request: Request,
      context: { params: Promise<{ jobId: string }> },
    ) {
      const authenticated = await authenticate(context)
      if (!authenticated.ok) return authenticated.response

      try {
        const saved = await deps.save(authenticated.user.id, authenticated.jobId)

        if (!saved) {
          return Response.json(
            { error: 'Lowongan tidak ditemukan atau sudah tidak aktif.' },
            { status: 404, headers: responseHeaders },
          )
        }

        return Response.json(
          { saved: true },
          { status: 200, headers: responseHeaders },
        )
      } catch {
        console.error('[jobs.saved] Save operation failed.')
        return Response.json(
          { error: 'Lowongan belum dapat disimpan. Coba lagi nanti.' },
          { status: 503, headers: responseHeaders },
        )
      }
    },

    async DELETE(
      _request: Request,
      context: { params: Promise<{ jobId: string }> },
    ) {
      const authenticated = await authenticate(context)
      if (!authenticated.ok) return authenticated.response

      try {
        await deps.remove(authenticated.user.id, authenticated.jobId)
        return Response.json(
          { saved: false },
          { status: 200, headers: responseHeaders },
        )
      } catch {
        console.error('[jobs.saved] Remove operation failed.')
        return Response.json(
          { error: 'Simpanan lowongan belum dapat dihapus. Coba lagi nanti.' },
          { status: 503, headers: responseHeaders },
        )
      }
    },
  }
}
