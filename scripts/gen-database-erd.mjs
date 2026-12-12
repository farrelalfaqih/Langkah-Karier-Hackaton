/**
 * Generator ERD Database Langkah Karier — dari dump produksi 2026-10-31.
 * Output: SVG domain-grouped (3 kolom panel), kartu per tabel (kolom + baris
 * + badge FK), kurva FK antar kartu, `users` disorot sebagai hub.
 * Jalankan: node scripts/gen-database-erd.mjs [output.svg]
 */
import { writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)

// ── Data produksi (psql information_schema + pg_constraint, 2026-10-31) ──
const TABLES = {
  analyses: { cols: 31, rows: 35 },
  analysis_credit_grants: { cols: 12, rows: 10 },
  analysis_credit_usages: { cols: 12, rows: 58 },
  analysis_credit_voucher_redemptions: { cols: 8, rows: 5 },
  analysis_credit_vouchers: { cols: 17, rows: 1 },
  application_events: { cols: 10, rows: 3 },
  blog_articles: { cols: 15, rows: 1 },
  campaign_reward_claims: { cols: 12, rows: 0 },
  email_change_requests: { cols: 8, rows: 2 },
  email_verification_tokens: { cols: 6, rows: 17 },
  job_applications: { cols: 15, rows: 2 },
  job_ingest_namespaces: { cols: 4, rows: 1 },
  job_ingest_receipts: { cols: 6, rows: 30858 },
  job_source_identity_state: { cols: 11, rows: 17034 },
  job_sources: { cols: 12, rows: 17035 },
  jobs: { cols: 14, rows: 17035 },
  password_reset_tokens: { cols: 6, rows: 10 },
  payment_orders: { cols: 28, rows: 18 },
  payment_webhook_events: { cols: 10, rows: 3 },
  products: { cols: 12, rows: 5 },
  rate_limit_windows: { cols: 3, rows: 28 },
  resume_ai_entitlements: { cols: 14, rows: 7 },
  resume_ai_generations: { cols: 19, rows: 4 },
  resume_documents: { cols: 8, rows: 0 },
  resume_versions: { cols: 7, rows: 74 },
  resumes: { cols: 9, rows: 13 },
  saved_jobs: { cols: 3, rows: 2 },
  sessions: { cols: 7, rows: 82 },
  suggestion_cache: { cols: 9, rows: 10 },
  todo_completion_days: { cols: 4, rows: 1 },
  todos: { cols: 11, rows: 2 },
  training_programs: { cols: 26, rows: 3 },
  tryout_attempts: { cols: 17, rows: 0 },
  tryout_categories: { cols: 8, rows: 4 },
  tryout_category_topics: { cols: 3, rows: 17 },
  tryout_credit_usages: { cols: 5, rows: 0 },
  tryout_exam_questions: { cols: 5, rows: 0 },
  tryout_exam_sections: { cols: 7, rows: 0 },
  tryout_exams: { cols: 23, rows: 0 },
  tryout_module_access: { cols: 9, rows: 0 },
  tryout_question_options: { cols: 7, rows: 0 },
  tryout_questions: { cols: 12, rows: 0 },
  tryout_topics: { cols: 7, rows: 11 },
  users: { cols: 9, rows: 23 },
}

// Sumber → target (58 FK dari pg_constraint).
const FKS = [
  ['analyses', 'resume_documents'], ['analyses', 'users'],
  ['analysis_credit_grants', 'resume_ai_entitlements'], ['analysis_credit_grants', 'users'],
  ['analysis_credit_usages', 'analyses'], ['analysis_credit_usages', 'analysis_credit_grants'], ['analysis_credit_usages', 'users'],
  ['analysis_credit_voucher_redemptions', 'analysis_credit_grants'], ['analysis_credit_voucher_redemptions', 'analysis_credit_vouchers'], ['analysis_credit_voucher_redemptions', 'resume_ai_entitlements'], ['analysis_credit_voucher_redemptions', 'users'],
  ['analysis_credit_vouchers', 'users'],
  ['application_events', 'job_applications'],
  ['blog_articles', 'users'],
  ['campaign_reward_claims', 'analysis_credit_grants'], ['campaign_reward_claims', 'users'],
  ['email_change_requests', 'users'],
  ['email_verification_tokens', 'users'],
  ['job_applications', 'resume_documents'], ['job_applications', 'users'],
  ['job_source_identity_state', 'jobs'],
  ['job_sources', 'jobs'],
  ['password_reset_tokens', 'users'],
  ['payment_orders', 'products'], ['payment_orders', 'users'],
  ['resume_ai_entitlements', 'users'],
  ['resume_ai_generations', 'resume_ai_entitlements'], ['resume_ai_generations', 'resumes'], ['resume_ai_generations', 'users'],
  ['resume_documents', 'resume_versions'],
  ['resumes', 'users'],
  ['resume_versions', 'resumes'],
  ['saved_jobs', 'jobs'], ['saved_jobs', 'users'],
  ['sessions', 'users'],
  ['todo_completion_days', 'users'],
  ['todos', 'users'],
  ['training_programs', 'users'],
  ['tryout_attempts', 'tryout_exams'], ['tryout_attempts', 'tryout_module_access'], ['tryout_attempts', 'users'],
  ['tryout_category_topics', 'tryout_categories'], ['tryout_category_topics', 'tryout_topics'],
  ['tryout_credit_usages', 'analysis_credit_grants'], ['tryout_credit_usages', 'tryout_module_access'],
  ['tryout_exam_questions', 'tryout_exams'], ['tryout_exam_questions', 'tryout_exam_sections'], ['tryout_exam_questions', 'tryout_questions'],
  ['tryout_exams', 'tryout_categories'], ['tryout_exams', 'users'],
  ['tryout_exam_sections', 'tryout_exams'],
  ['tryout_module_access', 'tryout_exams'], ['tryout_module_access', 'users'],
  ['tryout_question_options', 'tryout_questions'],
  ['tryout_questions', 'tryout_topics'], ['tryout_questions', 'users'],
]

// ── Domain & tata letak ──
const DOMAINS = [
  { key: 'tryout', label: 'Tryout', color: '#4f46e5', tables: ['tryout_categories', 'tryout_topics', 'tryout_category_topics', 'tryout_questions', 'tryout_question_options', 'tryout_exams', 'tryout_exam_sections', 'tryout_exam_questions', 'tryout_module_access', 'tryout_attempts', 'tryout_credit_usages'] },
  { key: 'analysis', label: 'Analisis CV', color: '#7c3aed', tables: ['analyses', 'suggestion_cache'] },
  { key: 'wallet', label: 'Wallet, Kredit &amp; Pembayaran', color: '#16a34a', tables: ['products', 'payment_orders', 'payment_webhook_events', 'analysis_credit_vouchers', 'analysis_credit_voucher_redemptions', 'analysis_credit_grants', 'analysis_credit_usages', 'campaign_reward_claims'] },
  { key: 'builder', label: 'CV Builder &amp; Todo', color: '#0891b2', tables: ['resumes', 'resume_versions', 'resume_documents', 'resume_ai_entitlements', 'resume_ai_generations', 'todos', 'todo_completion_days'] },
  { key: 'auth', label: 'Auth &amp; Pengguna', color: '#2563eb', tables: ['users', 'sessions', 'email_verification_tokens', 'password_reset_tokens', 'email_change_requests', 'rate_limit_windows'] },
  { key: 'jobs', label: 'Lowongan', color: '#d97706', tables: ['jobs', 'job_sources', 'job_source_identity_state', 'job_ingest_namespaces', 'job_ingest_receipts', 'saved_jobs'] },
  { key: 'tracker', label: 'Tracker Lamaran', color: '#ea580c', tables: ['job_applications', 'application_events'] },
  { key: 'content', label: 'Blog &amp; Training', color: '#db2777', tables: ['blog_articles', 'training_programs'] },
]
// Susunan 3 kolom panel: [kolom1, kolom2, kolom3]
const COLUMNS = [
  ['tryout', 'analysis', 'content'],
  ['wallet', 'builder'],
  ['auth', 'jobs', 'tracker'],
]

const CARD_H = 44
const CARD_GAP = 7
const PANEL_PAD = 14
const PANEL_HEADER_H = 46
const PANEL_GAP_X = 26
const PANEL_GAP_Y = 24
const PANEL_W = 486
const MARGIN = 28
const TITLE_H = 92

const CARD_X = new Map()
const CARD_Y = new Map()

let maxBottom = 0
COLUMNS.forEach((column, colIndex) => {
  const x = MARGIN + colIndex * (PANEL_W + PANEL_GAP_X)
  let y = MARGIN + TITLE_H
  for (const domainKey of column) {
    const domain = DOMAINS.find((d) => d.key === domainKey)
    const panelH = PANEL_HEADER_H + domain.tables.length * (CARD_H + CARD_GAP) - CARD_GAP + PANEL_PAD * 2 - 6
    // Panel digambar saat render teks; di sini cukup hitung posisi kartu.
    const panelTop = y
    domain.tables.forEach((table, i) => {
      CARD_X.set(table, x + PANEL_PAD)
      CARD_Y.set(table, panelTop + PANEL_PAD + PANEL_HEADER_H - 6 + i * (CARD_H + CARD_GAP))
    })
    y += panelH + PANEL_GAP_Y
  }
  maxBottom = Math.max(maxBottom, y)
})

const WIDTH = MARGIN * 2 + PANEL_W * 3 + PANEL_GAP_X * 2
const HEIGHT = maxBottom + MARGIN

function esc(text) {
  return String(text).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
}

function fmtRows(n) {
  if (n >= 1000) return `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)} rb`
  return String(n)
}

const parts = []
parts.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}" font-family="Segoe UI, Arial, sans-serif">`)
parts.push(`<rect width="${WIDTH}" height="${HEIGHT}" fill="#f6f9ff"/>`)

// Header
parts.push(`<text x="${MARGIN}" y="${MARGIN + 30}" font-size="26" font-weight="800" fill="#091b4a">Langkah Karier — Peta Database Produksi</text>`)
parts.push(`<text x="${MARGIN}" y="${MARGIN + 56}" font-size="14" fill="#526987">44 tabel · ${FKS.length} relasi FK · dump langsung dari PostgreSQL produksi 31 Oktober 2026 · angka = kolom | baris</text>`)
parts.push(`<rect x="${MARGIN}" y="${MARGIN + 66}" width="140" height="5" rx="2.5" fill="#2563eb"/>`)

// Panel domain + kartu
for (const domain of DOMAINS) {
  const xs = domain.tables.map((t) => CARD_X.get(t))
  const ys = domain.tables.map((t) => CARD_Y.get(t))
  const px = Math.min(...xs)
  const py = Math.min(...ys)
  const panelH = PANEL_HEADER_H + domain.tables.length * (CARD_H + CARD_GAP) - CARD_GAP + PANEL_PAD * 2 - 6
  parts.push(`<rect x="${px - PANEL_PAD}" y="${py - PANEL_PAD - PANEL_HEADER_H + 6}" width="${PANEL_W}" height="${panelH}" rx="14" fill="${domain.color}" fill-opacity="0.055" stroke="${domain.color}" stroke-opacity="0.35"/>`)
  parts.push(`<text x="${px}" y="${py - PANEL_PAD - PANEL_HEADER_H + 34}" font-size="15" font-weight="700" fill="${domain.color}">${domain.label}</text>`)
  parts.push(`<text x="${px + PANEL_W - PANEL_PAD * 2}" y="${py - PANEL_PAD - PANEL_HEADER_H + 34}" font-size="12" font-weight="600" fill="${domain.color}" fill-opacity="0.75" text-anchor="end">${domain.tables.length} tabel</text>`)

  for (const table of domain.tables) {
    const x = CARD_X.get(table)
    const y = CARD_Y.get(table)
    const info = TABLES[table]
    const isHub = table === 'users'
    const cardFill = isHub ? '#1d4ed8' : '#ffffff'
    const nameFill = isHub ? '#ffffff' : '#091b4a'
    const metaFill = isHub ? '#c7d7f8' : '#60728f'
    const stroke = isHub ? '#1d4ed8' : '#d5e1f1'
    parts.push(`<g>
  <rect x="${x}" y="${y}" width="${PANEL_W - PANEL_PAD * 2}" height="${CARD_H}" rx="9" fill="${cardFill}" stroke="${stroke}" ${isHub ? 'stroke-width="2"' : ''}/>
  <text x="${x + 12}" y="${y + 19}" font-size="12.5" font-weight="700" fill="${nameFill}">${esc(table)}</text>
  <text x="${x + 12}" y="${y + 34}" font-size="10" fill="${metaFill}">${info.cols} kolom · ${fmtRows(info.rows)} baris</text>
  <text x="${x + PANEL_W - PANEL_PAD * 2 - 14}" y="${y + 27}" font-size="10" font-weight="600" text-anchor="end" fill="${isHub ? '#ffffff' : domain.color}">${FKS.some(([s]) => s === table) ? 'FK →' : ''}</text>
</g>`)
  }
}

// Kurva FK (gambar setelah kartu agar terlihat menyambung, opacity rendah)
const edges = []
for (const [from, to] of FKS) {
  const x1 = CARD_X.get(from) + (PANEL_W - PANEL_PAD * 2)
  const y1 = CARD_Y.get(from) + CARD_H / 2
  const x2 = CARD_X.get(to)
  const y2 = CARD_Y.get(to) + CARD_H / 2
  // Sambungan dari tepi kanan/kiri kartu; jika target di panel sama/kiri, busurkan lewat bawah.
  const samePanel = Math.abs(CARD_X.get(from) - CARD_X.get(to)) < 10
  let d
  if (samePanel) {
    const mx = x1 + 26
    d = `M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2 + (PANEL_W - PANEL_PAD * 2) + 8} ${y2}`
    edges.push(`<path d="${d}" fill="none" stroke="#334e8d" stroke-opacity="0.34" stroke-width="1.1"/>`)
  } else if (x2 >= x1) {
    const mid = (x1 + x2) / 2
    d = `M ${x1} ${y1} C ${mid} ${y1}, ${mid} ${y2}, ${x2} ${y2}`
    edges.push(`<path d="${d}" fill="none" stroke="#334e8d" stroke-opacity="0.3" stroke-width="1.1"/>`)
  } else {
    const mid = (x1 + x2) / 2
    d = `M ${x1} ${y1} C ${x1 - 60} ${y1}, ${x2 + 60} ${y2}, ${x2} ${y2}`
    edges.push(`<path d="${d}" fill="none" stroke="#334e8d" stroke-opacity="0.3" stroke-width="1.1"/>`)
  }
}
parts.push(...edges)

// Catatan kaki
parts.push(`<text x="${MARGIN}" y="${HEIGHT - 10}" font-size="11" fill="#7d90ad">Kartu biru = users (hub utama — hampir semua domain ber-FK ke sana) · "FK →" = tabel memiliki relasi keluar · panah melengkung = FOREIGN KEY · ON DELETE cascade/restrict/set-null sesuai skema</text>`)
parts.push('</svg>')

const svg = parts.join('\n')
const out = process.argv[2] ?? 'database-erd.svg'
writeFileSync(out, svg, 'utf8')
console.log(`SVG ditulis: ${out} (${WIDTH}x${HEIGHT}, 44 tabel, ${FKS.length} FK)`)

// Render PNG untuk verifikasi visual (opsional, butuh sharp).
try {
  const sharp = require('sharp')
  sharp(out, { density: 96 })
    .resize({ width: Math.min(1600, WIDTH) })
    .png()
    .toFile(out.replace(/\.svg$/, '.png'))
    .then(() => console.log('PNG verifikasi ditulis'))
    .catch(() => console.log('PNG verifikasi gagal (abaikan)'))
} catch {
  console.log('sharp tidak tersedia — lewati render PNG')
}
