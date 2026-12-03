import { NextResponse } from 'next/server'

export async function POST() {
  return NextResponse.json(
    {
      error: 'Gunakan alur dashboard terbaru: unggah CV dan mulai analisis menggunakan Kredit.',
    },
    { status: 410 }
  )
}
