'use client'

import { useState } from 'react'
import { CopyIcon } from 'lucide-react'

export function CopyRevisionButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState(false)

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setError(false)
    } catch {
      setCopied(false)
      setError(true)
    }
  }

  return (
    <button type="button" onClick={copy} className="inline-flex items-center gap-2 rounded-lg border border-brand-200 bg-brand-50 px-3 py-2 text-sm font-semibold text-brand-700 hover:bg-brand-100 print:hidden">
      <CopyIcon className="h-4 w-4" />
      {error ? 'Gagal menyalin' : copied ? 'Tersalin' : 'Salin revisi'}
    </button>
  )
}
