import type { LucideIcon, LucideProps } from 'lucide-react'
import type { ComponentType } from 'react'

import { cn } from '@/lib/utils'

type IconComponent = ComponentType<LucideProps>

/**
 * Menampilkan dua ikon dan memilihnya lewat CSS (varian `halloween`), bukan
 * JavaScript. Aman untuk Server Component dan tidak berkedip saat tema berganti.
 * Pada tema terang, ikon Halloween berupa `display: none` sehingga tata letak
 * identik dengan satu ikon biasa.
 */
export function ThemeIcon({
  light: Light,
  halloween: Halloween,
  className,
  ...props
}: { light: IconComponent; halloween: IconComponent } & LucideProps) {
  return (
    <>
      <Light {...props} className={cn(className, 'halloween:hidden')} />
      <Halloween {...props} className={cn(className, 'hidden halloween:inline-block')} />
    </>
  )
}

/**
 * Membuat komponen ikon yang bisa dipakai di mana pun ikon lucide dipakai
 * (termasuk sebagai prop `icon: Icon`), sehingga situs pemakaiannya tidak
 * perlu diubah, cukup sumber impornya.
 */
export function themedIcon(light: IconComponent, halloween: IconComponent): LucideIcon {
  function Themed(props: LucideProps) {
    return <ThemeIcon light={light} halloween={halloween} {...props} />
  }
  Themed.displayName = `ThemedIcon(${light.displayName ?? 'Icon'}|${halloween.displayName ?? 'Icon'})`
  // Bertipe LucideIcon supaya bisa dipakai di tempat yang menyimpan ikon sebagai `LucideIcon`.
  // Aman: komponen ini hanya menerima dan meneruskan props lucide; `ref` tidak dipakai di situs mana pun.
  return Themed as unknown as LucideIcon
}
