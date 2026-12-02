import { NextRequest, NextResponse } from 'next/server'
import { and, eq, isNull } from 'drizzle-orm'

import { db } from '@/db'
import { users } from '@/db/schema/auth'
import { getCurrentUser } from '@/features/auth/server'
import { consumeAuthRateLimit } from '@/features/auth/security/rate-limit-store'
import { safeAuthNext } from '@/features/auth/utils/auth-navigation'
import {
  createSession,
  SESSION_COOKIE_NAME,
  SESSION_TTL_SECONDS,
} from '@/lib/auth/session'
import {
  buildGoogleAppUrl,
  decodeGoogleOauthFlow,
  exchangeGoogleCode,
  getGoogleRedirectUri,
  GOOGLE_OAUTH_STATE_COOKIE,
  isGoogleOAuthConfigured,
} from '@/lib/auth/google-oauth'

export const runtime = 'nodejs'

/** Kesalahan yang pesannya boleh ditampilkan langsung ke pengguna. */
class GoogleAuthUserError extends Error {}

/**
 * Callback Google: validasi state, tukar code, lalu
 * - login jika google_sub sudah dikenal;
 * - tautkan akun ber-email sama (email Google dianggap terverifikasi);
 * - atau buat akun baru yang langsung terverifikasi.
 * Session dibuat dengan mekanisme yang sama seperti login password.
 */
export async function GET(request: NextRequest) {
  const loginWithError = (message: string) =>
    NextResponse.redirect(
      buildGoogleAppUrl(`/login?error=${encodeURIComponent(message)}`, request.url),
    )

  const cookieFlags = {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
  }

  try {
    if (!isGoogleOAuthConfigured()) {
      return loginWithError('Masuk dengan Google belum tersedia.')
    }

    // Cookie state dihapus apa pun hasilnya; hanya dipakai sekali.
    const clearStateCookie = (response: NextResponse) => {
      response.cookies.set({
        name: GOOGLE_OAUTH_STATE_COOKIE,
        value: '',
        ...cookieFlags,
        maxAge: 0,
      })
      return response
    }

    const oauthError = request.nextUrl.searchParams.get('error')
    if (oauthError) {
      return clearStateCookie(
        loginWithError('Masuk dengan Google dibatalkan. Silakan coba lagi.'),
      )
    }

    const code = request.nextUrl.searchParams.get('code')
    const state = request.nextUrl.searchParams.get('state')
    const rawFlow = request.cookies.get(GOOGLE_OAUTH_STATE_COOKIE)?.value
    const flow = decodeGoogleOauthFlow(rawFlow, state)

    if (!flow || !code) {
      return clearStateCookie(
        loginWithError(
          'Sesi masuk Google tidak valid atau sudah kedaluwarsa. Silakan coba lagi.',
        ),
      )
    }

    const rateLimit = await consumeAuthRateLimit({
      request,
      operation: 'login',
    })
    if (!rateLimit.allowed) {
      return clearStateCookie(
        loginWithError(
          'Terlalu banyak percobaan masuk. Tunggu beberapa saat lalu coba lagi.',
        ),
      )
    }

    const profile = await exchangeGoogleCode({
      code,
      codeVerifier: flow.codeVerifier,
      redirectUri: getGoogleRedirectUri(),
    })

    if (!profile.email) {
      return clearStateCookie(
        loginWithError(
          'Akun Google tidak memberikan email. Gunakan akun Google dengan email terverifikasi.',
        ),
      )
    }

    // Pengguna yang sudah login → mode HUBUNGKAN: tautkan Google ke akun yang
    // sedang masuk, JANGAN membuat/masuk ke akun lain.
    const currentUser = await getCurrentUser()
    if (currentUser) {
      try {
        const target = await connectGoogleToAccount(currentUser.id, profile)
        return clearStateCookie(
          NextResponse.redirect(buildGoogleAppUrl(target, request.url)),
        )
      } catch (error) {
        if (error instanceof GoogleAuthUserError) {
          return clearStateCookie(
            NextResponse.redirect(
              buildGoogleAppUrl(
                `/dashboard/profil?google=error&msg=${encodeURIComponent(error.message)}`,
                request.url,
              ),
            ),
          )
        }
        throw error
      }
    }

    const account = await resolveGoogleAccount(profile)

    const now = new Date()
    if (!account.emailVerifiedAt) {
      // Email Google sudah diverifikasi Google; akun lama yang belum
      // terverifikasi ikut ditandai terverifikasi saat ditautkan.
      await db
        .update(users)
        .set({ emailVerifiedAt: now, updatedAt: now })
        .where(eq(users.id, account.id))
    }

    const token = await createSession(account.id)

    const response = NextResponse.redirect(
      buildGoogleAppUrl(safeAuthNext(flow.next), request.url),
    )
    response.cookies.set({
      name: SESSION_COOKIE_NAME,
      value: token,
      ...cookieFlags,
      maxAge: SESSION_TTL_SECONDS,
    })
    return clearStateCookie(response)
  } catch (error) {
    console.error(
      'AUTH_GOOGLE_CALLBACK_FAILED',
      error instanceof Error ? error.message : error,
    )
    if (error instanceof GoogleAuthUserError) {
      return loginWithError(error.message)
    }
    return loginWithError('Masuk dengan Google belum berhasil. Silakan coba lagi.')
  }
}

interface ResolvedAccount {
  id: string
  email: string
  emailVerifiedAt: Date | null
}

/**
 * Mode hubungkan: menautkan identitas Google ke akun yang SEDANG login.
 * Dilarang keras mengubah session — ini bukan alur masuk/ganti akun.
 */
async function connectGoogleToAccount(
  userId: string,
  profile: { sub: string; email: string; picture: string | null },
): Promise<string> {
  const [byGoogleSub] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.googleSub, profile.sub), isNull(users.deletedAt)))
    .limit(1)

  if (byGoogleSub && byGoogleSub.id !== userId) {
    throw new GoogleAuthUserError(
      'Akun Google ini sudah tertaut ke akun Langkah Karier lain.',
    )
  }

  const [byEmail] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.email, profile.email), isNull(users.deletedAt)))
    .limit(1)

  if (byEmail && byEmail.id !== userId) {
    throw new GoogleAuthUserError(
      'Email akun Google ini dipakai akun Langkah Karier lain, sehingga tidak bisa ditautkan.',
    )
  }

  const [account] = await db
    .select({
      googleSub: users.googleSub,
      avatarUrl: users.avatarUrl,
      deletedAt: users.deletedAt,
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1)

  if (!account || account.deletedAt) {
    throw new Error('Akun tidak ditemukan.')
  }

  if (account.googleSub !== profile.sub) {
    const now = new Date()
    try {
      await db
        .update(users)
        .set({
          googleSub: profile.sub,
          avatarUrl: account.avatarUrl ?? profile.picture,
          updatedAt: now,
        })
        .where(eq(users.id, userId))
    } catch (linkError) {
      // Unique violation: proses lain baru saja menautkan sub yang sama.
      console.warn(
        '[google-oauth] connect link race:',
        linkError instanceof Error ? linkError.message : linkError,
      )
      throw new GoogleAuthUserError(
        'Akun Google ini baru saja tertaut ke akun lain. Coba lagi.',
      )
    }
  }

  return '/dashboard/profil?google=connected'
}

async function resolveGoogleAccount(profile: {
  sub: string
  email: string
  name: string | null
  picture: string | null
}): Promise<ResolvedAccount> {
  const [byGoogleSub] = await db
    .select({
      id: users.id,
      email: users.email,
      emailVerifiedAt: users.emailVerifiedAt,
      deletedAt: users.deletedAt,
    })
    .from(users)
    .where(eq(users.googleSub, profile.sub))
    .limit(1)

  if (byGoogleSub) {
    if (byGoogleSub.deletedAt) {
      throw new GoogleAuthUserError('Akun ini sudah dihapus.')
    }
    return {
      id: byGoogleSub.id,
      email: byGoogleSub.email,
      emailVerifiedAt: byGoogleSub.emailVerifiedAt,
    }
  }

  const [byEmail] = await db
    .select({
      id: users.id,
      email: users.email,
      googleSub: users.googleSub,
      emailVerifiedAt: users.emailVerifiedAt,
      fullName: users.fullName,
      avatarUrl: users.avatarUrl,
      deletedAt: users.deletedAt,
    })
    .from(users)
    .where(eq(users.email, profile.email))
    .limit(1)

  if (byEmail) {
    if (byEmail.deletedAt) {
      throw new GoogleAuthUserError('Akun ini sudah dihapus.')
    }
    if (byEmail.googleSub && byEmail.googleSub !== profile.sub) {
      throw new GoogleAuthUserError(
        'Email ini sudah terhubung dengan akun Google lain. Masuk dengan akun Google tersebut.',
      )
    }

    const now = new Date()
    try {
      await db
        .update(users)
        .set({
          googleSub: profile.sub,
          avatarUrl: byEmail.avatarUrl ?? profile.picture,
          fullName: byEmail.fullName ?? profile.name,
          emailVerifiedAt: byEmail.emailVerifiedAt ?? now,
          updatedAt: now,
        })
        .where(eq(users.id, byEmail.id))
    } catch (linkError) {
      // Pelanggaran unique google_sub berarti proses lain baru saja menautkan
      // akun yang sama; itu tetap hasil yang diharapkan, lanjutkan login.
      console.warn(
        '[google-oauth] account link race:',
        linkError instanceof Error ? linkError.message : linkError,
      )
    }

    return {
      id: byEmail.id,
      email: byEmail.email,
      emailVerifiedAt: byEmail.emailVerifiedAt ?? now,
    }
  }

  const [created] = await db
    .insert(users)
    .values({
      email: profile.email,
      googleSub: profile.sub,
      fullName: profile.name,
      avatarUrl: profile.picture,
      emailVerifiedAt: new Date(),
    })
    .onConflictDoNothing({ target: users.email })
    .returning({
      id: users.id,
      email: users.email,
      emailVerifiedAt: users.emailVerifiedAt,
    })

  if (created) return created

  // Race: email baru saja didaftarkan lewat jalur lain. Tautkan lalu login.
  const [raced] = await db
    .select({
      id: users.id,
      email: users.email,
      googleSub: users.googleSub,
      emailVerifiedAt: users.emailVerifiedAt,
      deletedAt: users.deletedAt,
    })
    .from(users)
    .where(eq(users.email, profile.email))
    .limit(1)

  if (!raced || raced.deletedAt) {
    throw new Error('Akun Google belum dapat ditautkan.')
  }

  try {
    await db
      .update(users)
      .set({
        googleSub: raced.googleSub ?? profile.sub,
        avatarUrl: profile.picture,
        updatedAt: new Date(),
      })
      .where(eq(users.id, raced.id))
  } catch {
    // Dua proses menautkan bersamaan; abaikan dan lanjutkan login.
  }

  return {
    id: raced.id,
    email: raced.email,
    emailVerifiedAt: raced.emailVerifiedAt,
  }
}
