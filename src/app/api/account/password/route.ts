import { and, eq, isNull } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { z } from 'zod'

import { db } from '@/db'
import { sessions, users } from '@/db/schema/auth'
import { consumeWindowRateLimit } from '@/features/auth/security/rate-limit-store'
import { getCurrentUser } from '@/features/auth/server'
import { hashPassword, verifyPassword } from '@/lib/auth/password'
import { SESSION_COOKIE_NAME } from '@/lib/auth/session'
import { parseJsonBody } from '@/lib/http/parse-json'

const PASSWORD_RATE_LIMIT_MAX = 5
const PASSWORD_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000

const requestSchema = z.object({
  // Wajib hanya saat mengganti password yang sudah ada; akun Google tanpa
  // password boleh mengosongkannya (mode setel password pertama).
  currentPassword: z.string().max(200).optional(),
  newPassword: z
    .string()
    .min(8, 'Password baru minimal 8 karakter.')
    .max(200, 'Password baru maksimal 200 karakter.'),
  confirmPassword: z
    .string()
    .min(1, 'Konfirmasi password wajib diisi.')
    .max(200, 'Konfirmasi password terlalu panjang.'),
}).refine((data) => data.newPassword === data.confirmPassword, {
  message: 'Konfirmasi password baru tidak sama.',
  path: ['confirmPassword'],
})

export async function POST(request: Request) {
  const currentUser = await getCurrentUser()

  if (!currentUser) {
    return NextResponse.json(
      { error: 'Sesi login sudah berakhir. Silakan masuk kembali.' },
      { status: 401 },
    )
  }

  try {
    const parsed = await parseJsonBody(request, requestSchema, 'Data tidak valid.')

    if (!parsed.ok) {
      return parsed.response
    }

    const rateLimit = await consumeWindowRateLimit({
      key: `account-password:${currentUser.id}`,
      limit: PASSWORD_RATE_LIMIT_MAX,
      windowMs: PASSWORD_RATE_LIMIT_WINDOW_MS,
    })
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: 'Terlalu banyak percobaan ubah password. Tunggu beberapa saat lalu coba lagi.' },
        {
          status: 429,
          headers: { 'Retry-After': String(rateLimit.retryAfterSeconds) },
        },
      )
    }

    const [account] = await db
      .select({ passwordHash: users.passwordHash })
      .from(users)
      .where(eq(users.id, currentUser.id))
      .limit(1)

    if (!account) {
      return NextResponse.json(
        { error: 'Data akun tidak ditemukan.' },
        { status: 404 },
      )
    }

    // Mode setel password pertama: akun Google tanpa password boleh membuat
    // password tanpa password lama — identitasnya sudah diverifikasi session.
    if (!account.passwordHash) {
      if (parsed.data.currentPassword) {
        return NextResponse.json(
          { error: 'Akun ini belum memakai password. Isi password baru saja.' },
          { status: 400 },
        )
      }

      const newPasswordHash = await hashPassword(parsed.data.newPassword)

      await db
        .update(users)
        .set({ passwordHash: newPasswordHash, updatedAt: new Date() })
        .where(eq(users.id, currentUser.id))

      // Tidak mencabut session: belum ada password sebelumnya, jadi tidak ada
      // sesi lama yang perlu dilindungi, dan user tidak perlu login ulang.
      return NextResponse.json({
        ok: true,
        message: 'Password berhasil dibuat. Sekarang kamu bisa masuk dengan email dan password.',
      })
    }

    if (!parsed.data.currentPassword) {
      return NextResponse.json(
        { error: 'Password saat ini wajib diisi.' },
        { status: 400 },
      )
    }

    const currentPasswordValid = await verifyPassword(
      parsed.data.currentPassword,
      account.passwordHash,
    )

    if (!currentPasswordValid) {
      return NextResponse.json(
        { error: 'Password saat ini tidak sesuai.' },
        { status: 400 },
      )
    }

    if (await verifyPassword(parsed.data.newPassword, account.passwordHash)) {
      return NextResponse.json(
        { error: 'Password baru harus berbeda dari password saat ini.' },
        { status: 400 },
      )
    }

    const passwordHash = await hashPassword(parsed.data.newPassword)

    await db.transaction(async (tx) => {
      const now = new Date()
      await tx
        .update(users)
        .set({ passwordHash, updatedAt: now })
        .where(eq(users.id, currentUser.id))

      await tx
        .update(sessions)
        .set({ revokedAt: now })
        .where(and(
          eq(sessions.userId, currentUser.id),
          isNull(sessions.revokedAt),
        ))
    })

    const response = NextResponse.json({
      ok: true,
      message: 'Password berhasil diperbarui. Silakan masuk kembali.',
    })
    response.cookies.set(SESSION_COOKIE_NAME, '', {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 0,
    })
    return response
  } catch (error) {
    console.error(
      'ACCOUNT_PASSWORD_CHANGE_FAILED',
      error instanceof Error ? error.message : error,
    )

    return NextResponse.json(
      { error: 'Password belum dapat diperbarui. Coba lagi.' },
      { status: 500 },
    )
  }
}
