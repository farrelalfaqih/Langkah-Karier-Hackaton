import { NextResponse } from 'next/server'

export async function POST() {
  return NextResponse.json({ error: 'Endpoint top up saldo sudah tidak digunakan.' }, { status: 410 })
}
