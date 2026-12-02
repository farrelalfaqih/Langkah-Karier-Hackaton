import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

import { ImageResponse } from 'next/og'

export const runtime = 'nodejs'

export const alt =
  'Langkah Karier — Analisis CV, cari lowongan, dan kelola lamaran kerja'
export const size = {
  width: 1200,
  height: 630,
}
export const contentType = 'image/png'

export default async function OpenGraphImage() {
  const screenshot = await readFile(
    join(process.cwd(), 'public/images/social/opengraph-home.png'),
  )
  const screenshotSource = Uint8Array.from(screenshot).buffer
  const imageSource = screenshotSource as unknown as string

  return new ImageResponse(
    (
      <div
        style={{
          display: 'flex',
          width: '100%',
          height: '100%',
          overflow: 'hidden',
          background: '#f2f7ff',
        }}
      >
        <img
          src={imageSource}
          width="1200"
          height="630"
          alt=""
          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
        />
      </div>
    ),
    size,
  )
}
