/**
 * Ikon bertema Halloween.
 *
 *   node scripts/theme-icons.cjs generate  tulis ulang src/components/ui/theme-icons.ts dari tabel PAIRS
 *   node scripts/theme-icons.cjs apply     generate, lalu pindahkan impor ikon bertema di seluruh src/
 *                                          dari 'lucide-react' ke '@/components/ui/theme-icons'
 *
 * Aman dijalankan ulang. Untuk menambah pasangan: tambahkan baris di PAIRS, lalu jalankan `apply`.
 *
 * Yang sengaja TIDAK dipasangkan: ikon fungsional (panah, chevron, tutup, tambah, centang, hapus,
 * edit, simpan, cari, menu, keluar, loading, unduh/unggah, salin), ikon status (info, peringatan,
 * sukses, galat), dan ikon identitas pengguna. Pengguna mengenali fungsinya dari bentuk ikon.
 */
const fs = require('fs')
const path = require('path')

const root = path.resolve(__dirname, '..')
const SRC = path.join(root, 'src')
const TARGET = path.join(SRC, 'components', 'ui', 'theme-icons.ts')

// [ikon terang, ikon Halloween, makna]. Ikon Halloween 'Pumpkin' = SVG kustom (halloween-icons.tsx).
const PAIRS = [
  ['Sparkles', 'WandSparkles', 'fitur AI → tongkat sihir'],
  ['Bot', 'Ghost', 'asisten AI → hantu'],
  ['BrainCircuit', 'Orbit', 'kecerdasan AI → bola kristal'],
  ['Rocket', 'WandSparkles', 'mulai/luncurkan → tongkat sihir'],
  ['Coins', 'Candy', 'saldo Kredit → permen'],
  ['Crown', 'Gem', 'Langkah Go → permata'],
  ['Award', 'Gem', 'penghargaan → permata'],
  ['WalletCards', 'Gem', 'paket & kredit → permata'],
  ['Ticket', 'CandyCane', 'voucher → permen tongkat'],
  ['TicketPercent', 'CandyCane', 'voucher/diskon → permen tongkat'],
  ['ShoppingCart', 'CandyCane', 'beli paket → permen tongkat'],
  ['Compass', 'Flashlight', 'langkah berikutnya → senter'],
  ['FilePenLine', 'ScrollText', 'CV → gulungan mantra'],
  ['FileText', 'Scroll', 'laporan → gulungan'],
  ['LayoutTemplate', 'Scroll', 'template → gulungan'],
  ['ClipboardList', 'Scroll', 'daftar → gulungan'],
  ['FileQuestion', 'Scroll', 'soal → gulungan'],
  ['BookOpen', 'Scroll', 'buku → gulungan'],
  ['BookOpenText', 'ScrollText', 'panduan → gulungan mantra'],
  ['BookOpenCheck', 'FlaskConical', 'tryout → ramuan'],
  ['BriefcaseBusiness', 'KeyRound', 'lamaran → kunci'],
  ['Briefcase', 'KeyRound', 'pekerjaan → kunci'],
  ['LibraryBig', 'Castle', 'kelas → kastil'],
  ['ShieldCheck', 'Castle', 'keamanan → benteng'],
  ['GraduationCap', 'Swords', 'bootcamp → pedang'],
  ['Lightbulb', 'Pumpkin', 'tips → labu'],
  ['StickyNote', 'Feather', 'catatan → pena bulu'],
  ['CalendarClock', 'Hourglass', 'tenggat → jam pasir'],
  ['CalendarDays', 'Hourglass', 'jadwal → jam pasir'],
  ['CalendarCheck', 'Hourglass', 'jadwal → jam pasir'],
  ['Calendar', 'Hourglass', 'tanggal → jam pasir'],
  ['Clock3', 'Hourglass', 'durasi → jam pasir'],
  ['Clock', 'Hourglass', 'waktu → jam pasir'],
  ['Trophy', 'Skull', 'peringkat → tengkorak (hanya lencana kecil)'],
]

const PUMPKIN = 'Pumpkin'

function generate() {
  const lightNames = [...new Set(PAIRS.map((p) => p[0]))].sort()
  const halloweenNames = [...new Set(PAIRS.map((p) => p[1]).filter((n) => n !== PUMPKIN))].sort()
  const lines = []
  lines.push('/**')
  lines.push(' * DIHASILKAN oleh scripts/theme-icons.cjs. Jangan diedit tangan; ubah tabel PAIRS di skrip itu.')
  lines.push(' *')
  lines.push(' * Pasangan ikon terang → Halloween. Nama ekspor sama dengan ikon lucide aslinya (dengan atau tanpa')
  lines.push(' * akhiran "Icon"), jadi untuk memakai versi bertema cukup ganti sumber impor:')
  lines.push(' *')
  lines.push(" *   import { SparklesIcon } from '@/components/ui/theme-icons'")
  lines.push(' *')
  lines.push(' * Yang sengaja TIDAK ada di sini: ikon fungsional (panah, tutup, tambah, centang, hapus, edit, simpan,')
  lines.push(' * cari, menu, keluar, loading), ikon status, dan ikon navigasi sidebar.')
  lines.push(' */')
  lines.push('import {')
  for (const n of lightNames) lines.push(`  ${n}Icon as L${n},`)
  for (const n of halloweenNames) lines.push(`  ${n}Icon as H${n},`)
  lines.push("} from 'lucide-react'")
  lines.push('')
  lines.push("import { PumpkinIcon } from './halloween-icons'")
  lines.push("import { themedIcon } from './theme-icon'")
  lines.push('')
  for (const [light, halloween, note] of PAIRS) {
    const right = halloween === PUMPKIN ? 'PumpkinIcon' : `H${halloween}`
    lines.push(`export const ${light}Icon = themedIcon(L${light}, ${right}) // ${note}`)
  }
  lines.push('')
  lines.push('// Nama tanpa akhiran "Icon", untuk file yang mengimpor ikon dengan nama itu.')
  for (const [light] of PAIRS) lines.push(`export const ${light} = ${light}Icon`)
  lines.push('')
  fs.writeFileSync(TARGET, lines.join('\n'))
  return PAIRS.length
}

// ---------- apply ----------
const EXCLUDED = new Set([
  'src/components/dashboard/DashboardShell.tsx', // ikon navigasi sidebar tetap
  'src/components/ui/illustrated-icons.tsx', // ikon kompatibilitas yang diuji sebagai vektor lucide
  'src/components/ui/theme-icon.tsx',
  'src/components/ui/theme-toggle.tsx',
  'src/components/ui/halloween-icons.tsx',
  'src/components/dashboard/halloween-decor.tsx',
])

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) return e.name === 'node_modules' ? [] : walk(p)
    return e.name.endsWith('.tsx') ? [p] : []
  })
}

function apply() {
  const count = generate()
  const themed = new Set()
  for (const [light] of PAIRS) { themed.add(light); themed.add(`${light}Icon`) }

  const IMPORT = /import\s*(type\s+)?\{([^}]*)\}\s*from\s*'lucide-react'\r?\n?/g
  const report = []
  for (const file of walk(SRC)) {
    const rel = path.relative(root, file).replace(/\\/g, '/')
    if (EXCLUDED.has(rel)) continue
    let text = fs.readFileSync(file, 'utf8')
    const moved = []
    const eol = text.includes('\r\n') ? '\r\n' : '\n'
    const next = text.replace(IMPORT, (whole, isType, body) => {
      if (isType) return whole
      const specs = body.split(',').map((s) => s.trim()).filter(Boolean)
      const keep = [], move = []
      for (const spec of specs) {
        const imported = spec.replace(/^type\s+/, '').split(/\s+as\s+/)[0].trim()
        if (!spec.startsWith('type ') && themed.has(imported)) move.push(spec)
        else keep.push(spec)
      }
      if (!move.length) return whole
      moved.push(...move)
      const fmt = (names, from) => names.length > 4
        ? `import {${eol}${names.map((n) => `  ${n},`).join(eol)}${eol}} from '${from}'${eol}`
        : `import { ${names.join(', ')} } from '${from}'${eol}`
      return (keep.length ? fmt(keep, 'lucide-react') : '') + `// Ikon bertema: ikon terang di tema biasa, ikon Halloween di tema Halloween (lihat theme-icons.ts).${eol}` + fmt(move, '@/components/ui/theme-icons')
    })
    if (moved.length) {
      // gabungkan bila file sudah mengimpor theme-icons sebelumnya
      const merged = mergeThemeImports(next, eol)
      fs.writeFileSync(file, merged)
      report.push([rel, moved.length])
    }
  }
  console.log(`pasangan: ${count}; file diubah: ${report.length}; ikon dipindah: ${report.reduce((n, [, c]) => n + c, 0)}`)
  for (const [f, c] of report.sort((a, b) => b[1] - a[1])) console.log(`  ${c}\t${f}`)
}

function mergeThemeImports(text, eol) {
  const re = /import\s*\{([^}]*)\}\s*from\s*'@\/components\/ui\/theme-icons'\r?\n?/g
  const matches = [...text.matchAll(re)]
  if (matches.length < 2) return text
  const names = [...new Set(matches.flatMap((m) => m[1].split(',').map((s) => s.trim()).filter(Boolean)))]
  let first = true
  const out = text.replace(re, () => {
    if (!first) return ''
    first = false
    return names.length > 4
      ? `import {${eol}${names.map((n) => `  ${n},`).join(eol)}${eol}} from '@/components/ui/theme-icons'${eol}`
      : `import { ${names.join(', ')} } from '@/components/ui/theme-icons'${eol}`
  })
  // buang komentar penanda ganda yang tertinggal
  const marker = '// Ikon bertema: ikon terang di tema biasa, ikon Halloween di tema Halloween (lihat theme-icons.ts).'
  const parts = out.split(marker + eol)
  return parts.length > 2 ? parts[0] + marker + eol + parts.slice(1).join('') : out
}

const mode = process.argv[2]
if (mode === 'generate') console.log(`pasangan: ${generate()}`)
else if (mode === 'apply') apply()
else { console.error('pakai: node scripts/theme-icons.cjs generate|apply'); process.exit(1) }
