import { NextResponse } from 'next/server'

export async function POST() {
  return NextResponse.json({ error: 'Top up saldo sudah diganti dengan pembelian paket dan Kredit.' }, { status: 410 })
}
