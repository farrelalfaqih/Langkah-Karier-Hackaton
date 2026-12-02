import { NextRequest, NextResponse } from 'next/server'

import {
  revokeSession,
  SESSION_COOKIE_NAME,
} from '@/lib/auth/session'

export async function POST(request: NextRequest) {
  try {
    const token = request.cookies.get(SESSION_COOKIE_NAME)?.value

    if (token) {
      await revokeSession(token)
    }
  } catch (error) {
    console.error(
      'AUTH_SIGNOUT_FAILED',
      error instanceof Error ? error.message : error,
    )
  }

  // A relative Location keeps the browser on its current public domain,
  // even when the app receives an internal localhost URL behind a proxy.
  const response = new NextResponse(null, {
    status: 303,
    headers: { Location: '/' },
  })

  response.cookies.set({
    name: SESSION_COOKIE_NAME,
    value: '',
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  })

  return response
}
