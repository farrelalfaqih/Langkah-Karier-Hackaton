'use client'

import { MoonStarIcon, SunMediumIcon } from 'lucide-react'
import { usePathname } from 'next/navigation'
import * as React from 'react'

import { ThemeIcon } from '@/components/ui/theme-icon'
import { THEME_STORAGE_KEY, isThemeEnabledPath, type ThemeName } from '@/lib/theme'

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  return () => observer.disconnect()
}

const getSnapshot = () => document.documentElement.getAttribute('data-theme') === 'halloween'
const getServerSnapshot = () => false

function applyTheme(theme: ThemeName) {
  const root = document.documentElement
  if (theme === 'halloween') root.setAttribute('data-theme', 'halloween')
  else root.removeAttribute('data-theme')
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme)
  } catch {
    // Pilihan tetap berlaku untuk sesi ini walau tidak bisa disimpan.
  }
}

/**
 * Tombol ganti tema Terang / Halloween. Hanya tampil di halaman yang sudah
 * mendukung tema (lihat THEME_DISABLED_PREFIXES). Ikonnya dipilih lewat CSS supaya
 * tidak berkedip saat hidrasi.
 */
export function ThemeToggle({ className }: { className?: string }) {
  const pathname = usePathname()
  const halloween = React.useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)

  if (!isThemeEnabledPath(pathname)) return null

  return (
    <button
      type="button"
      onClick={() => applyTheme(halloween ? 'light' : 'halloween')}
      aria-pressed={halloween}
      aria-label={halloween ? 'Kembali ke tema terang' : 'Aktifkan tema Halloween'}
      title={halloween ? 'Kembali ke tema terang' : 'Aktifkan tema Halloween'}
      className={
        className ??
        'flex h-9 w-9 items-center justify-center rounded-full border border-line text-body transition-colors hover:bg-page hover:text-brand-700'
      }
    >
      <ThemeIcon light={MoonStarIcon} halloween={SunMediumIcon} className="h-[18px] w-[18px]" aria-hidden="true" />
    </button>
  )
}
