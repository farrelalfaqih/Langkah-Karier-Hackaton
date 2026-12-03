'use client'

import { useState } from 'react'
import { CopyRevisionButton } from '../v4/CopyRevisionButton'

export function FocusedRewriteTabs({
  cleanBullets,
  guidedBullets,
}: {
  cleanBullets: readonly string[]
  guidedBullets: readonly string[]
}) {
  const hasGuided = guidedBullets.length > 0
  const hasClean = cleanBullets.length > 0
  const [mode, setMode] = useState<'clean' | 'guided'>(hasClean ? 'clean' : 'guided')
  const activeBullets = mode === 'clean' && hasClean ? cleanBullets : guidedBullets

  if (activeBullets.length === 0) return null

  return (
    <div className="mt-3 rounded-xl border border-emerald-200/80 bg-emerald-50/30 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] font-bold uppercase tracking-wide text-emerald-900">
          Sesudah — Versi ARC ({mode === 'clean' ? 'Siap Salin Bersih' : 'Pola Lengkap [isi datamu]'})
        </p>
        {hasClean && hasGuided && (
          <div className="inline-flex rounded-lg border border-neutral-200 bg-white p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setMode('clean')}
              className={`rounded-md px-2.5 py-1 font-semibold transition ${
                mode === 'clean' ? 'bg-brand-600 text-white' : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              Siap Salin
            </button>
            <button
              type="button"
              onClick={() => setMode('guided')}
              className={`rounded-md px-2.5 py-1 font-semibold transition ${
                mode === 'guided' ? 'bg-brand-600 text-white' : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              Pola Lengkap [ ]
            </button>
          </div>
        )}
      </div>
      <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-neutral-800">
        {activeBullets.map((bullet, i) => (
          <li key={i}>{bullet}</li>
        ))}
      </ul>
      {mode === 'guided' && (
        <p className="mt-2 text-[11px] text-amber-800">
          Isi bagian dalam kurung siku <code>[ ]</code> dengan datamu sendiri. Hapus bagian <code>[ ]</code> bila datanya tidak ada; jangan mengarang angka.
        </p>
      )}
      <div className="mt-2.5">
        <CopyRevisionButton text={activeBullets.map((b) => `• ${b}`).join('\n')} />
      </div>
    </div>
  )
}
