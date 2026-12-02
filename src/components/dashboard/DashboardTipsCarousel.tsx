'use client'

import Link from 'next/link'
import { ArrowRightIcon, ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'
import { LightbulbIcon } from '@/components/ui/theme-icons'
import * as React from 'react'

const tips = [
  {
    title: 'Gunakan kata kunci yang relevan dengan posisi tujuan',
    description: 'Sesuaikan skill dan istilah penting di CV dengan kebutuhan posisi agar lebih mudah dikenali recruiter dan sistem ATS.',
  },
  {
    title: 'Tulis pencapaian dengan hasil yang terukur',
    description: 'Tambahkan angka, persentase, waktu, atau dampak nyata supaya pengalamanmu terasa lebih kuat dan mudah dipercaya.',
  },
  {
    title: 'Gunakan CV yang mudah dibaca dan selalu terbaru',
    description: 'Susun pengalaman secara jelas, cek penulisan, dan gunakan informasi yang benar-benar bisa kamu pertanggungjawabkan.',
  },
]

export function DashboardTipsCarousel() {
  const [activeIndex, setActiveIndex] = React.useState(0)
  const [hovered, setHovered] = React.useState(false)
  const [focused, setFocused] = React.useState(false)
  const [reducedMotion, setReducedMotion] = React.useState(true)
  const touchStart = React.useRef<number | null>(null)

  React.useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setReducedMotion(preference.matches)
    update()
    preference.addEventListener('change', update)
    return () => preference.removeEventListener('change', update)
  }, [])

  React.useEffect(() => {
    if (hovered || focused || reducedMotion) return
    const timer = window.setInterval(() => {
      setActiveIndex((current) => (current + 1) % tips.length)
    }, 7000)
    return () => window.clearInterval(timer)
  }, [hovered, focused, reducedMotion])

  function move(direction: -1 | 1) {
    setActiveIndex((current) => (current + direction + tips.length) % tips.length)
  }

  function handleTouchEnd(event: React.TouchEvent<HTMLDivElement>) {
    if (touchStart.current === null) return
    const distance = event.changedTouches[0]?.clientX - touchStart.current
    touchStart.current = null
    if (Math.abs(distance) < 40) return
    move(distance > 0 ? -1 : 1)
  }

  return (
    <section
      role="region"
      aria-roledescription="carousel"
      aria-label="Tips karier"
      className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-[20px] border border-line bg-surface"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false) }}
    >
      <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-amber-50 text-amber-500">
            <LightbulbIcon className="h-[18px] w-[18px]" />
          </span>
          <h2 className="text-sm font-extrabold text-heading">Tips Hari Ini</h2>
          <span className="hidden text-xs text-muted sm:inline">· {activeIndex + 1} / {tips.length}</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="hidden gap-1 sm:flex" aria-label="Pilih tips">{tips.map((tip, index) => (
            <button key={tip.title} type="button" onClick={() => setActiveIndex(index)} aria-label={`Tampilkan tips ${index + 1}`} aria-pressed={activeIndex === index} className="flex h-6 w-6 items-center">
              <span className={`h-1.5 w-full rounded-full ${activeIndex === index ? 'bg-brand-600' : 'bg-brand-100'}`} />
            </button>
          ))}</div>
          <button type="button" onClick={() => move(-1)} aria-label="Tips sebelumnya" className="flex h-8 w-8 items-center justify-center rounded-full border border-line text-heading transition hover:bg-page">
            <ChevronLeftIcon className="h-4 w-4" />
          </button>
          <button type="button" onClick={() => move(1)} aria-label="Tips berikutnya" className="flex h-8 w-8 items-center justify-center rounded-full border border-line text-heading transition hover:bg-page">
            <ChevronRightIcon className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div
        className="flex min-w-0 flex-1 flex-col justify-center overflow-hidden"
        onTouchStart={(event) => { touchStart.current = event.touches[0]?.clientX ?? null }}
        onTouchEnd={handleTouchEnd}
      >
        <div className="flex transition-transform duration-500 ease-out motion-reduce:transition-none" style={{ transform: `translateX(-${activeIndex * 100}%)` }}>
          {tips.map((tip, index) => {
            return (
              <article key={tip.title} className="min-w-full px-5 py-4" aria-hidden={activeIndex !== index}>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
                  <div className="min-w-0">
                    <h3 className="text-base font-extrabold leading-snug tracking-tight text-heading">{tip.title}</h3>
                    <p className="mt-1 text-xs leading-5 text-muted sm:text-sm sm:leading-6">{tip.description}</p>
                  </div>
                  <Link href="/blog" className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-brand-700 hover:underline">
                    Lihat semua tips <ArrowRightIcon className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </article>
            )
          })}
        </div>
      </div>
    </section>
  )
}
