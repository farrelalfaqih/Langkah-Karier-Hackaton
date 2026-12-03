'use client'

import { BarChart3Icon, LeafIcon, StarIcon, UserRoundIcon } from 'lucide-react'
// Ikon bertema: ikon terang di tema biasa, ikon Halloween di tema Halloween (lihat theme-icons.ts).
import { GraduationCapIcon } from '@/components/ui/theme-icons'
import { cn } from '@/lib/utils'
import type { CareerLevel } from '../types/analysis.types'

const options = [
  { value: 'internship', label: 'Magang', description: 'Pelajar / mahasiswa', icon: GraduationCapIcon, color: 'text-brand-600' },
  { value: 'fresh_graduate', label: 'Fresh Graduate', description: '0–1 tahun pengalaman', icon: LeafIcon, color: 'text-emerald-500' },
  { value: 'junior', label: 'Junior', description: '1–3 tahun pengalaman', icon: UserRoundIcon, color: 'text-brand-600' },
  { value: 'mid_level', label: 'Mid-Level', description: '3–7 tahun pengalaman', icon: BarChart3Icon, color: 'text-brand-600' },
  { value: 'senior', label: 'Senior', description: '7+ tahun pengalaman', icon: StarIcon, color: 'text-amber-500' },
] as const

interface CareerLevelSelectorProps {
  value: CareerLevel | null
  onChange: (value: CareerLevel) => void
  disabled?: boolean
  error?: string
}

export function CareerLevelSelector({ value, onChange, disabled, error }: CareerLevelSelectorProps) {
  return (
    <div role="radiogroup" aria-label="Level karier">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {options.map((option) => (
          <button key={option.value} type="button" role="radio" aria-checked={value === option.value} disabled={disabled} onClick={() => onChange(option.value)}
            className={cn('min-h-[86px] rounded-lg border px-2.5 py-2.5 text-left transition-colors disabled:pointer-events-none disabled:opacity-60',
              value === option.value ? 'border-brand-600 bg-[color:var(--hx-eef5ff)] ring-1 ring-brand-200' : 'border-[color:var(--hx-e1ecfc)] bg-white hover:border-brand-300 hover:bg-[color:var(--hx-f7faff)]')}>
            <div className="flex items-center gap-1.5"><option.icon className={cn('h-4 w-4 shrink-0', option.color)} /><span className="text-[11px] font-bold leading-4 text-[color:var(--hx-091b4a)]">{option.label}</span></div>
            <p className="mt-1 pl-[22px] text-[10px] leading-4 text-[color:var(--hx-607ca7)]">{option.description}</p>
          </button>
        ))}
      </div>
      {error && <p className="mt-1.5 text-xs text-red-600">{error}</p>}
    </div>
  )
}
