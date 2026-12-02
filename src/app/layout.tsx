import type { Metadata } from 'next'
import '@fontsource-variable/plus-jakarta-sans'
import 'katex/dist/katex.min.css'
import './globals.css'
import { ThemeSync } from '@/components/ui/theme-sync'
import { buildThemeInitScript } from '@/lib/theme'

export const metadata: Metadata = {
  metadataBase: new URL('https://langkahkarier.biz.id'),
  title: 'Langkah Karier — Cek CV, Cari Kerja, Track Lamaran',
  description: 'Cek skor CV, temukan lowongan dari berbagai sumber, dan pantau progres kariermu.',
  verification: {
    google: 'zVWyG0qvLb3pe2QMUVGtcKqxOBHTPPhZrIRJiyR0G2E',
  },
  icons: {
    icon: '/images/brand/logo-mark-langkah-karier.svg',
    shortcut: '/images/brand/logo-mark-langkah-karier.svg',
    apple: '/images/brand/logo-mark-langkah-karier.webp',
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    // suppressHydrationWarning: skrip tema di <head> memasang `data-theme` sebelum React hydrate.
    <html lang="id" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: buildThemeInitScript() }} />
      </head>
      <body className="bg-page text-heading antialiased">
        <ThemeSync />
        {children}
      </body>
    </html>
  )
}
