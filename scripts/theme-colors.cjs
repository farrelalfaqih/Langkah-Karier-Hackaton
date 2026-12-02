/**
 * Warna tema untuk Langkah Karier.
 *
 *   node scripts/theme-colors.cjs apply     ubah hex langsung di src/ menjadi variabel --hx-*, lalu generate CSS
 *   node scripts/theme-colors.cjs generate  hanya membuat ulang src/app/theme-generated.css
 *
 * `apply` aman dijalankan ulang (idempoten): hex yang sudah menjadi variabel tidak disentuh.
 *
 * Cara kerja: `text-[#091b4a]` menjadi `text-[color:var(--hx-091b4a)]`. Di tema terang
 * `--hx-091b4a` bernilai persis `#091b4a`, jadi tampilan tidak berubah. Di tema Halloween
 * nilainya diganti padanan gelap yang dihitung dari warna aslinya (lihat toHalloween).
 */
const fs = require('fs')
const path = require('path')

const root = path.resolve(__dirname, '..')
const SRC = path.join(root, 'src')
const GENERATED = path.join(SRC, 'app', 'theme-generated.css')

// ---------- util warna ----------
const norm = (hex) => {
  let h = hex.replace('#', '').toLowerCase()
  if (h.length === 3) h = h.split('').map((c) => c + c).join('')
  return h
}
function toHsl(hex) {
  const h = norm(hex)
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
  const max = Math.max(r, g, b), min = Math.min(r, g, b)
  const l = (max + min) / 2
  const d = max - min
  let hue = 0, s = 0
  if (d) {
    s = d / (1 - Math.abs(2 * l - 1))
    if (max === r) hue = ((g - b) / d) % 6
    else if (max === g) hue = (b - r) / d + 2
    else hue = (r - g) / d + 4
    hue = (hue * 60 + 360) % 360
  }
  return [hue, s * 100, l * 100]
}
function fromHsl(h, s, l) {
  s /= 100; l /= 100
  const k = (n) => (n + h / 30) % 12
  const a = s * Math.min(l, 1 - l)
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))
  const to = (x) => Math.round(Math.max(0, Math.min(1, x)) * 255).toString(16).padStart(2, '0')
  return to(f(0)) + to(f(8)) + to(f(4))
}
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))
function curve(points, x) {
  for (let i = 0; i < points.length - 1; i++) {
    const [x0, y0] = points[i], [x1, y1] = points[i + 1]
    if (x >= x0 && x <= x1) return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0)
  }
  return points[points.length - 1][1]
}

// Kecerahan terang -> kecerahan gelap. Ujung atas (putih, tint halus) sengaja dibuat sedikit
// naik supaya kartu putih tetap sedikit lebih terang dari latar halaman (#0f0b1a), seperti tema terang.
const LIGHTNESS_CURVE = [
  [0, 98], [8, 96], [15, 92], [22, 86], [30, 80], [40, 74], [53, 64], [70, 46], [85, 32],
  [90, 28], [93, 24], [94.5, 18], [96, 14], [97, 10], [98.5, 11], [100, 12],
]
const NEUTRAL_HUE = 262 // ungu malam
const NEUTRAL_SAT = 28
const ORANGE = [25, 92, 57]

function toHalloween(hex) {
  if (norm(hex) === 'ffffff') return '1a1328' // putih = permukaan kartu (--surface)
  const [h, s, l] = toHsl(hex)
  const blueish = h >= 195 && h <= 255
  if (s < 8) return fromHsl(NEUTRAL_HUE, 12, curve(LIGHTNESS_CURVE, l)) // abu-abu / putih / hitam
  if (blueish && s >= 55 && l >= 28 && l <= 78) return fromHsl(...ORANGE) // biru aksen -> oranye labu
  const mapped = curve(LIGHTNESS_CURVE, l)
  const isBackground = l >= 80
  const isDarkText = l <= 35
  if (isBackground || isDarkText) {
    if (blueish) return fromHsl(NEUTRAL_HUE, NEUTRAL_SAT, mapped)
    return fromHsl(h, Math.min(s * (isBackground ? 0.5 : 0.85), 55), mapped)
  }
  if (blueish) return fromHsl(NEUTRAL_HUE, NEUTRAL_SAT, mapped) // biru-abu redup (teks sekunder)
  return fromHsl(h, s, clamp(l, 52, 64)) // hijau/merah/kuning/ungu sedang: tetap, pastikan terbaca
}

// ---------- berkas ----------
function walk(dir, exts) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) return e.name === 'node_modules' ? [] : walk(p, exts)
    return exts.some((x) => e.name.endsWith(x)) && !e.name.endsWith('.d.ts') && p !== GENERATED ? [p] : []
  })
}

// ---------- apply ----------
const PURE_CLASS = /([A-Za-z0-9_-]+)-\[(#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3}))\](\/\d{1,3})?/g
const GRADIENT_CLASS = /-\[((?:linear|radial|conic)-gradient\([^\]\s]*)\]/g
const HEX_IN_VALUE = /#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})(?![0-9a-zA-Z])/g

function rewriteSource(text) {
  let changed = 0
  let out = text.replace(PURE_CLASS, (match, util, hex, opacity) => {
    const base = util.split('-')[0]
    const [, , l] = toHsl(hex)
    const scrim = base === 'bg' && opacity && l < 22 // lapisan gelap transparan: tetap gelap di tema apa pun
    changed++
    return `${util}-[color:var(--hx-${scrim ? 'scrim-' : ''}${norm(hex)})]${opacity ?? ''}`
  })
  out = out.replace(GRADIENT_CLASS, (match, inner) => {
    changed++
    return `-[${inner.replace(HEX_IN_VALUE, (h) => `var(--hx-${norm(h)})`)}]`
  })
  return { out, changed }
}

// Putih transparan (rgb(255 255 255 / 97%), rgba(255,255,255,.6)) -> campuran --surface.
// Di tema terang --surface = #fff sehingga hasilnya identik; di tema Halloween ikut menjadi kartu gelap.
const WHITE_SLASH = /rgb\(\s*255\s+255\s+255\s*\/\s*([\d.]+)(%?)\s*\)/g
const WHITE_COMMA = /rgba\(\s*255\s*,\s*255\s*,\s*255\s*,\s*([\d.]+)(%?)\s*\)/g
const surfaceMix = (alpha, pct) => {
  const value = pct ? Number(alpha) : Number(alpha) * 100
  return `color-mix(in srgb, var(--surface) ${Number(value.toFixed(2))}%, transparent)`
}

// Di CSS: hanya baris deklarasi (bukan selektor id seperti #main).
function rewriteCss(text) {
  let changed = 0
  const fix = (s) => s
    .replace(WHITE_SLASH, (m, a, p) => { changed++; return surfaceMix(a, p) })
    .replace(WHITE_COMMA, (m, a, p) => { changed++; return surfaceMix(a, p) })
    .replace(/(^|[\s:,(])(#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3}))(?![0-9a-zA-Z_-])/g, (m, pre, hex) => {
      changed++
      return `${pre}var(--hx-${norm(hex)})`
    })
  const out = text
    .split('\n')
    .map((line) => {
      if (/^\s*\/\*/.test(line)) return line
      // Aturan satu baris (`.kelas { ... }`): selektor tidak disentuh, hanya isi setelah `{`.
      const brace = line.indexOf('{')
      if (brace >= 0) return line.slice(0, brace + 1) + fix(line.slice(brace + 1))
      return line.includes(':') ? fix(line) : line
    })
    .join('\n')
  return { out, changed }
}

function apply() {
  const report = []
  for (const file of walk(SRC, ['.tsx', '.ts'])) {
    const text = fs.readFileSync(file, 'utf8')
    const { out, changed } = rewriteSource(text)
    if (changed) { fs.writeFileSync(file, out); report.push([path.relative(root, file), changed]) }
  }
  // globals.css: hanya bagian setelah blok tema (CSS situs/auth lama). Token dan tema tidak disentuh.
  const globals = path.join(SRC, 'app', 'globals.css')
  const gText = fs.readFileSync(globals, 'utf8')
  const marker = '.lk-bat--slow { animation-duration: 10s; animation-delay: -3s; }\n}'
  const cut = gText.indexOf(marker)
  if (cut < 0) throw new Error('penanda akhir blok tema tidak ditemukan di globals.css')
  const splitAt = cut + marker.length
  const g = rewriteCss(gText.slice(splitAt))
  if (g.changed) { fs.writeFileSync(globals, gText.slice(0, splitAt) + g.out); report.push(['src/app/globals.css (bagian situs)', g.changed]) }
  for (const file of walk(SRC, ['.css']).filter((f) => f.endsWith('.module.css'))) {
    const r = rewriteCss(fs.readFileSync(file, 'utf8'))
    if (r.changed) { fs.writeFileSync(file, r.out); report.push([path.relative(root, file), r.changed]) }
  }
  console.log(`diubah: ${report.reduce((n, [, c]) => n + c, 0)} warna di ${report.length} file`)
  for (const [f, c] of report.sort((a, b) => b[1] - a[1])) console.log(`  ${c}\t${f}`)
}

// ---------- generate ----------
const PALETTE_FAMILIES = ['emerald', 'amber', 'red', 'slate', 'neutral', 'blue', 'violet', 'rose', 'sky', 'indigo', 'green', 'cyan', 'orange', 'fuchsia', 'gray', 'teal']

function generate() {
  const used = new Set()
  for (const file of walk(SRC, ['.tsx', '.ts', '.css'])) {
    for (const m of fs.readFileSync(file, 'utf8').matchAll(/--hx-((?:scrim-)?[0-9a-f]{6})\b/g)) used.add(m[1])
  }
  const names = [...used].sort()
  const light = names.map((n) => `  --hx-${n}: #${n.replace('scrim-', '')};`)
  const dark = names.map((n) => `  --hx-${n}: #${n.startsWith('scrim-') ? '000000' : toHalloween(n)};`)

  // Nilai palet Tailwind asli, supaya area `data-theme="light"` bisa memulihkannya.
  const themeCss = fs.readFileSync(path.join(root, 'node_modules', 'tailwindcss', 'theme.css'), 'utf8')
  const palette = []
  for (const fam of PALETTE_FAMILIES) {
    for (const m of themeCss.matchAll(new RegExp(`--color-${fam}-(\\d+):\\s*([^;]+);`, 'g'))) palette.push(`  --color-${fam}-${m[1]}: ${m[2].trim()};`)
  }
  const paletteBlock = ['  --color-white: #fff;', ...palette]

  const globalsText = fs.readFileSync(path.join(SRC, 'app', 'globals.css'), 'utf8')
  const rootStart = globalsText.indexOf(':root,\n[data-theme="light"] {')
  if (rootStart < 0) throw new Error('blok :root, [data-theme="light"] tidak ditemukan di globals.css')
  const rootBody = globalsText.slice(globalsText.indexOf('{', rootStart) + 1, globalsText.indexOf('\n}', rootStart))

  const css = [
    '/* DIHASILKAN oleh scripts/theme-colors.cjs. Jangan diedit tangan; jalankan ulang skripnya. */',
    '',
    '/* Tema terang: nilai asli tiap warna, sehingga tampilan tidak berubah. */',
    ':root,',
    '[data-theme="light"] {',
    ...light,
    '}',
    '',
    '/* Area yang harus tetap terang di dalam tema Halloween (kertas CV, gambar soal, dan sebagainya). */',
    '[data-theme="light"] {',
    '  color-scheme: light;',
    '  color: var(--foreground);',
    ...paletteBlock,
    '}',
    '',
    '/* Tema Halloween: padanan gelap dihitung dari warna terang. */',
    '[data-theme="halloween"] {',
    ...dark,
    '}',
    '',
    '/* Cetak selalu terang, apa pun tema yang dipilih. */',
    '@media print {',
    '  :root[data-theme="halloween"] {',
    '    color-scheme: light;',
    rootBody.replace(/^/gm, '  ').replace(/^\s*\n/gm, ''),
    ...light.map((l) => '  ' + l),
    ...paletteBlock.map((l) => '  ' + l),
    '  }',
    '}',
    '',
  ].join('\n')
  fs.writeFileSync(GENERATED, css)
  console.log(`generate: ${names.length} warna -> ${path.relative(root, GENERATED)} (${css.split('\n').length} baris)`)
}

const mode = process.argv[2]
if (mode === 'apply') { apply(); generate() }
else if (mode === 'generate') generate()
else { console.error('pakai: node scripts/theme-colors.cjs apply|generate'); process.exit(1) }
