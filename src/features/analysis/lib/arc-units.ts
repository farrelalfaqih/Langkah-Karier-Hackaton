/** Satu paragraf tetap satu unit ARC; daftar dinilai per item yang terlihat. */
export interface ArcSourceUnits {
  format: 'paragraph' | 'bullets'
  units: string[]
  intro?: string
}

const BULLET_START = /^\s*(?:[•●▪◦‣⁃*]|[-–—](?=\s)|\d{1,2}[.)](?=\s))\s*/u
const ACTION_LINE_START = /^(?:Melakukan|Membuat|Membangun|Mengembangkan|Merancang|Menyusun|Mengelola|Memimpin|Membantu|Berkoordinasi|Menangani|Menganalisis|Menilai|Menguji|Meneliti|Melatih|Mengintegrasikan|Menghasilkan|Mencapai|Meraih|Mengotomatisasi|Membersihkan|Memvalidasi|Mengikuti|Bertanggung|Mengurus|Mendesain|Menyediakan|Designed|Developed|Built|Managed|Led|Created|Conducted|Analyzed|Analysed|Implemented|Coordinated|Collaborated|Sorted|Scanned|Identified|Worked|Directed|Served|Covered)\b/

export function splitArcSourceUnits(content: string | undefined): ArcSourceUnits {
  const lines = (content ?? '').split(/\r?\n/).map(line => line.trim()).filter(Boolean)
  const units: string[] = []
  let current = ''
  let sawBullet = false
  const intro: string[] = []

  for (const line of lines) {
    const marker = line.match(BULLET_START)
    if (marker) {
      sawBullet = true
      if (current) units.push(current)
      current = line.slice(marker[0].length).trim()
    } else if (sawBullet && current) {
      // PDF sering membungkus satu bullet ke beberapa baris visual.
      current += ` ${line}`
    } else if (!sawBullet) {
      intro.push(line)
    }
  }
  if (sawBullet && current) units.push(current)

  if (sawBullet && units.length > 0) {
    return { format: 'bullets', units, ...(intro.length ? { intro: intro.join(' ') } : {}) }
  }

  // Line wrap, titik, dan kata penghubung tidak membelah paragraf.
  return { format: 'paragraph', units: [(content ?? '').replace(/\s+/g, ' ').trim()] }
}
