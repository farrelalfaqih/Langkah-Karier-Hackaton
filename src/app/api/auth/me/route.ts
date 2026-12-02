import { NextResponse } from 'next/server'
import { getCurrentUser } from '@/features/auth/server'

export const runtime = 'nodejs'

export async function GET() {
  const user = await getCurrentUser()
  return NextResponse.json(
    { authenticated: Boolean(user) },
    {
      headers: {
        'Cache-Control': 'no-store, max-age=0',
      },
    },
  )
}
