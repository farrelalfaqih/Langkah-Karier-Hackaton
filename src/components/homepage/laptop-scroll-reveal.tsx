'use client'

import { useEffect, useRef, type ReactNode } from 'react'

// Mengisi CSS variable --open (0 = laptop tertutup, 1 = terbuka penuh)
// berdasarkan posisi scroll. CSS yang memutuskan kapan efeknya dipakai
// (desktop dan tanpa reduced-motion); tanpa JS laptop tetap terbuka.
export function LaptopScrollReveal({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return

    let frame = 0

    const update = () => {
      frame = 0
      const rect = el.getBoundingClientRect()
      const vh = window.innerHeight
      // Mulai membuka saat bagian atas laptop masuk di 95% tinggi layar,
      // terbuka penuh saat berada di sekitar 35% tinggi layar.
      const start = vh * 0.95
      const end = vh * 0.35
      const raw = (start - rect.top) / (start - end)
      const progress = Math.min(1, Math.max(0, raw))
      // easeOutCubic supaya gerak awal terasa responsif dan akhirnya halus.
      const eased = 1 - Math.pow(1 - progress, 3)
      el.style.setProperty('--open', eased.toFixed(3))
    }

    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }

    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [])

  return <div ref={ref}>{children}</div>
}
