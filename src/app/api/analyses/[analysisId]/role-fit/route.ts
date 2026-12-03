import { NextResponse } from 'next/server'

export const runtime = 'nodejs'

export async function POST() {
  return NextResponse.json(
    { error: 'Endpoint role-fit versi lama sudah tidak digunakan pada Analisis CV V5.2.' },
    { status: 410 },
  )
}
