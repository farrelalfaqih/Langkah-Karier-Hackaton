import type { Metadata } from 'next'

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
  },
}

export default function LegacyAnalysisLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return children
}
