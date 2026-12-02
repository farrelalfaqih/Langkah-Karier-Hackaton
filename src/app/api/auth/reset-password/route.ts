import { NextResponse } from 'next/server'
import { and, eq, gt, isNull } from 'drizzle-orm'

import { db } from '@/db'
import { passwordResetTokens, users } from '@/db/schema/auth'
import { hashPassword } from '@/lib/auth/password'
import { revokeAllUserSessions } from '@/lib/auth/session'
import { hashPasswordResetToken } from '@/lib/auth/password-reset'

export async function POST(request: Request) {
  try {
    const body = await request.json()

    const token =
      typeof body.token === 'string'
        ? body.token.trim()
        : ''

    const password =
      typeof body.password === 'string'
        ? body.password
        : ''

    if (!token || !password) {
      return NextResponse.json(
        {
          error: 'Token dan password wajib diisi.',
        },
        { status: 400 },
      )
    }

    if (password.length < 8) {
      return NextResponse.json(
        {
          error: 'Password minimal 8 karakter.',
        },
        { status: 400 },
      )
    }

    const tokenHash = hashPasswordResetToken(token)
    const now = new Date()

    const result = await db.transaction(async (tx) => {
      const [record] = await tx
        .select({
          tokenId: passwordResetTokens.id,
          userId: users.id,
        })
        .from(passwordResetTokens)
        .innerJoin(
          users,
          eq(passwordResetTokens.userId, users.id),
        )
        .where(
          and(
            eq(passwordResetTokens.tokenHash, tokenHash),
            isNull(passwordResetTokens.usedAt),
            gt(passwordResetTokens.expiresAt, now),
          ),
        )
        .limit(1)

      if (!record) {
        return null
      }

      const passwordHash = await hashPassword(password)

      const [updatedUser] = await tx
        .update(users)
        .set({
          passwordHash,
          updatedAt: new Date(),
        })
        .where(eq(users.id, record.userId))
        .returning({
          id: users.id,
        })

      if (!updatedUser) {
        throw new Error('User tidak ditemukan saat reset password')
      }

      const [usedToken] = await tx
        .update(passwordResetTokens)
        .set({
          usedAt: new Date(),
        })
        .where(
          and(
            eq(passwordResetTokens.id, record.tokenId),
            isNull(passwordResetTokens.usedAt),
          ),
        )
        .returning({
          id: passwordResetTokens.id,
        })

      if (!usedToken) {
        throw new Error('Token reset sudah digunakan')
      }

      return {
        userId: updatedUser.id,
      }
    })

    if (!result) {
      return NextResponse.json(
        {
          error:
            'Link reset password tidak valid atau sudah kedaluwarsa.',
        },
        { status: 400 },
      )
    }

    await revokeAllUserSessions(result.userId)

    return NextResponse.json({
      ok: true,
      message: 'Password berhasil diubah. Silakan login kembali.',
    })
  } catch (error) {
    console.error(
      'AUTH_RESET_PASSWORD_FAILED',
      error instanceof Error ? error.message : error,
    )

    return NextResponse.json(
      {
        error: 'Terjadi kesalahan saat reset password.',
      },
      { status: 500 },
    )
  }
}
