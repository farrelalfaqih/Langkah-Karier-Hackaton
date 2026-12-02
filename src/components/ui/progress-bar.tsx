'use client'

import { cn } from '@/lib/utils'

interface ProgressBarProps {
  value: number       // current score
  max: number         // max score
  label?: string      // optional label shown above
  showValues?: boolean // show "value/max" text
  className?: string
  size?: 'sm' | 'md'
}

function getProgressColor(pct: number): string {
  if (pct >= 85) return 'bg-green-500'
  if (pct >= 65) return 'bg-brand-600'
  if (pct >= 45) return 'bg-amber-500'
  return 'bg-red-500'
}

export function ProgressBar({
  value,
  max,
  label,
  showValues = true,
  className,
  size = 'md',
}: ProgressBarProps) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0
  const color = getProgressColor(pct)
  const heightClass = size === 'sm' ? 'h-1.5' : 'h-2.5'

  return (
    <div className={cn('w-full', className)}>
      {(label || showValues) && (
        <div className="flex justify-between items-center mb-1">
          {label && <span className="text-xs text-neutral-600">{label}</span>}
          {showValues && (
            <span className="text-xs font-medium text-neutral-700 ml-auto">
              {value}/{max}
            </span>
          )}
        </div>
      )}
      <div className={cn('w-full rounded-full bg-neutral-100', heightClass)}>
        <div
          className={cn('rounded-full transition-all duration-500', heightClass, color)}
          style={{ width: `${pct}%` }}
          role="progressbar"
          aria-valuenow={value}
          aria-valuemin={0}
          aria-valuemax={max}
        />
      </div>
    </div>
  )
}
