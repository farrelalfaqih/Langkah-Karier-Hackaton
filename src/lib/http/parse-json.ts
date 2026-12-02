import { NextResponse } from 'next/server'
import type { z } from 'zod'

export type ParseJsonResult<T> =
  | { ok: true; data: T }
  | { ok: false; response: NextResponse }

/**
 * Mem-parse body JSON dan memvalidasinya dengan Zod schema.
 * Mengembalikan 400 Bad Request jika body bukan JSON valid atau gagal validasi.
 */
export async function parseJsonBody<TSchema extends z.ZodTypeAny>(
  request: Request,
  schema: TSchema,
  fallbackMessage = 'Data permintaan tidak valid.',
): Promise<ParseJsonResult<z.infer<TSchema>>> {
  let raw: unknown
  try {
    raw = await request.json()
  } catch {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Format body JSON tidak valid.' },
        { status: 400 },
      ),
    }
  }

  const parsed = schema.safeParse(raw)
  if (!parsed.success) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? fallbackMessage },
        { status: 400 },
      ),
    }
  }

  return { ok: true, data: parsed.data }
}
