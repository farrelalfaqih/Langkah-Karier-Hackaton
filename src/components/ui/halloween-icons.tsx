import { forwardRef } from 'react'
import type { LucideProps } from 'lucide-react'

type HalloweenIconProps = LucideProps

function accessibilityProps(label: string | undefined) {
  return label ? { role: 'img' as const } : { 'aria-hidden': true as const }
}

/** Labu jack-o'-lantern bergaya outline lucide. */
export const PumpkinIcon = forwardRef<SVGSVGElement, HalloweenIconProps>(function PumpkinIcon(
  { size = 24, color = 'currentColor', strokeWidth = 2, className, 'aria-label': ariaLabel, ...props },
  ref,
) {
  return (
    <svg
      ref={ref}
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-label={ariaLabel}
      {...accessibilityProps(ariaLabel)}
      {...props}
    >
      <path d="M12 6c-1.8-1.5-5.4-1.2-7.2.8C2.6 9.2 3 14.7 5.5 17.5 7.4 19.6 9.9 20 12 20s4.6-.4 6.5-2.5C21 14.7 21.4 9.2 19.2 6.8 17.4 4.8 13.8 4.5 12 6Z" />
      <path d="M12 6c-1.1 2.2-1.1 9.8 0 14M12 6c1.1 2.2 1.1 9.8 0 14M12 6c0-1.4.7-2.5 2-3" />
      <path d="m7.5 11 1.3-1 1.2 1M14 11l1.2-1 1.3 1M8 15.5c1.3.9 2.6 1.3 4 1.3s2.7-.4 4-1.3" />
    </svg>
  )
})

/** Siluet kelelawar bergaya outline lucide. */
export const BatIcon = forwardRef<SVGSVGElement, HalloweenIconProps>(function BatIcon(
  { size = 24, color = 'currentColor', strokeWidth = 2, className, 'aria-label': ariaLabel, ...props },
  ref,
) {
  return (
    <svg
      ref={ref}
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-label={ariaLabel}
      {...accessibilityProps(ariaLabel)}
      {...props}
    >
      <path d="M12 18c-1.6-2.7-3.8-4.2-6.6-4.6L3 16c-.2-4.2.8-7.5 3-10 2.6.7 4.6 2.2 6 4.5 1.4-2.3 3.4-3.8 6-4.5 2.2 2.5 3.2 5.8 3 10l-2.4-2.6c-2.8.4-5 1.9-6.6 4.6Z" />
      <path d="m9 8-1-3M15 8l1-3M10 13h.01M14 13h.01" />
    </svg>
  )
})

/** Jaring laba-laba sudut bergaya outline lucide. */
export const SpiderWebIcon = forwardRef<SVGSVGElement, HalloweenIconProps>(function SpiderWebIcon(
  { size = 24, color = 'currentColor', strokeWidth = 2, className, 'aria-label': ariaLabel, ...props },
  ref,
) {
  return (
    <svg
      ref={ref}
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-label={ariaLabel}
      {...accessibilityProps(ariaLabel)}
      {...props}
    >
      <path d="M3 3h18v18M3 3l18 18M12 3c0 5-4 9-9 9M17 3c0 7.7-6.3 14-14 14" />
      <path d="M7.2 7.2A6.8 6.8 0 0 0 12 12M11.9 11.9A12.8 12.8 0 0 0 17 17" />
    </svg>
  )
})
