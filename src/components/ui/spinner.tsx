import { LoaderCircleIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

interface SpinnerProps {
  className?: string
  size?: 'sm' | 'md' | 'lg'
  label?: string
}

const sizeMap = {
  sm: 'w-4 h-4',
  md: 'w-6 h-6',
  lg: 'w-10 h-10',
}

export function Spinner({ className, size = 'md', label = 'Memuat...' }: SpinnerProps) {
  return (
    <span role="status" aria-label={label} className={cn('inline-block', sizeMap[size], className)}>
      <LoaderCircleIcon className="h-full w-full animate-spin text-brand-600" aria-hidden="true" />
    </span>
  )
}
