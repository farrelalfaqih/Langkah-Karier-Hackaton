import { eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'

import { db } from '@/db'
import { users } from '@/db/schema/auth'
import { getCurrentUser } from '@/features/auth/server'

export const runtime = 'nodejs'

/**
 * Memutus tautan akun Google dari akun yang sedang login.
 * Ditolak bila akun tidak memiliki password — tanpa password dan tanpa
 * Google, akun tidak akan bisa diakses siapa pun.
 */
export async function DELETE() {
  const currentUser = await getCurrentUser()

  if (!currentUser) {
    return NextResponse.json(
      { error: 'Sesi login sudah berakhir. Silakan masuk kembali.' },
      { status: 401 },
    )
  }

  try {
    const [account] = await db
      .select({
        googleSub: users.googleSub,
        passwordHash: users.passwordHash,
      })
      .from(users)
      .where(eq(users.id, currentUser.id))
      .limit(1)

    if (!account) {
      return NextResponse.json(
        { error: 'Data akun tidak ditemukan.' },
        { status: 404 },
      )
    }

    if (!account.googleSub) {
      return NextResponse.json(
        { error: 'Akunmu belum tertaut ke Google.' },
        { status: 400 },
      )
    }

    if (!account.passwordHash) {
      return NextResponse.json(
        {
          error:
            'Setel password terlebih dahulu di halaman ini sebelum memutus tautan Google, agar akunmu tetap bisa diakses.',
        },
        { status: 400 },
      )
    }

    await db
      .update(users)
      .set({ googleSub: null, updatedAt: new Date() })
      .where(eq(users.id, currentUser.id))

    return NextResponse.json({
      ok: true,
      message: 'Tautan akun Google berhasil diputus.',
    })
  } catch (error) {
    console.error(
      'ACCOUNT_GOOGLE_UNLINK_FAILED',
      error instanceof Error ? error.message : error,
    )
    return NextResponse.json(
      { error: 'Tautan Google belum dapat diputus. Coba lagi.' },
      { status: 500 },
    )
  }
}
