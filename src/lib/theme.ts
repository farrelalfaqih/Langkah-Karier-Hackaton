/**
 * Tema tampilan Langkah Karier. Modul murni tanpa React supaya bisa dipakai
 * skrip anti-kedip di <head>, komponen client, dan test.
 *
 * Tema "light" = tanpa atribut `data-theme` di <html>.
 * Tema "halloween" = `data-theme="halloween"`.
 *
 * Tema berlaku di seluruh situs (halaman publik dan dashboard). Warna ditangani lewat
 * variabel CSS (lihat scripts/theme-colors.cjs), dan area yang harus tetap terang, seperti
 * kertas CV, diberi `data-theme="light"`.
 */

export const THEME_STORAGE_KEY = 'lk-theme'

export type ThemeName = 'light' | 'halloween'

/**
 * Path yang sengaja tetap terang karena bukan halaman antarmuka: endpoint API (termasuk
 * unduhan PDF) dan gambar sosial dirender di server tanpa tema.
 */
export const THEME_DISABLED_PREFIXES: readonly string[] = ['/api', '/opengraph-image', '/auth/signout']

export function normalizePathname(pathname: string | null | undefined): string {
  const trimmed = (pathname ?? '').replace(/\/+$/, '')
  return trimmed === '' ? '/' : trimmed
}

export function isThemeEnabledPath(pathname: string | null | undefined): boolean {
  const path = normalizePathname(pathname)
  return !THEME_DISABLED_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`))
}

export function parseTheme(value: string | null | undefined): ThemeName {
  return value === 'halloween' ? 'halloween' : 'light'
}

/**
 * Skrip inline yang berjalan sinkron saat HTML di-parse (sebelum paint).
 * Mengikuti panduan "preventing flash before hydration" di dokumentasi Next.js.
 * Sengaja ditulis tanpa sintaks modern karena dieksekusi apa adanya di browser.
 */
export function buildThemeInitScript(): string {
  return (
    '(function(){try{' +
    'var p=location.pathname.replace(/\\/+$/,"")||"/";' +
    `var d=${JSON.stringify(THEME_DISABLED_PREFIXES)};` +
    'for(var i=0;i<d.length;i++){if(p===d[i]||p.indexOf(d[i]+"/")===0)return}' +
    `if(localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)})==="halloween")` +
    'document.documentElement.setAttribute("data-theme","halloween")' +
    '}catch(e){}})()'
  )
}
