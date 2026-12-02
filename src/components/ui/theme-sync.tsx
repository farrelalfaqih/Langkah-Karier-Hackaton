'use client'

import { usePathname } from 'next/navigation'
import * as React from 'react'

import { THEME_STORAGE_KEY, isThemeEnabledPath, parseTheme } from '@/lib/theme'

/**
 * Menyamakan atribut `data-theme` di <html> dengan pilihan tersimpan dan halaman
 * yang sedang dibuka. Skrip di <head> menangani muatan pertama; komponen ini
 * menangani navigasi antarhalaman (client-side) dan memasang ulang atribut yang
 * dihapus React pada remount Strict Mode di mode dev.
 * Tidak merender apa pun.
 */
export function ThemeSync() {
  const pathname = usePathname()

  React.useLayoutEffect(() => {
    let stored: string | null = null
    try {
      stored = window.localStorage.getItem(THEME_STORAGE_KEY)
    } catch {
      // localStorage bisa diblokir (mode privat); anggap tema terang.
    }
    const root = document.documentElement
    if (isThemeEnabledPath(pathname) && parseTheme(stored) === 'halloween') {
      root.setAttribute('data-theme', 'halloween')
    } else {
      root.removeAttribute('data-theme')
    }
  }, [pathname])

  return null
}
