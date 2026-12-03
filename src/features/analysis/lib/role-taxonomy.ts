/**
 * Taksonomi role — konstanta murni (client-safe: tanpa import server).
 *
 * Konstanta/list (bukan DB/CMS), tumbuh dari
 * kata yang jatuh ke `unmapped`. L1 (fungsi di file ini) deterministik;
 * L2 (LLM closed-set) ada di analysis-v4.service.ts.
 */

export const TAXONOMY_VERSION = 'taxonomy-v2'

export interface RoleFamily {
  id: string
  label: string
  /** Sinonim ID/EN huruf kecil — exact/phrase match. */
  aliases: readonly string[]
  /** Kata kunci pembeda untuk skor L1 (word-boundary). */
  keywords: readonly string[]
  /** Sinyal inti — dipakai Role Fit (P2) sebagai klaster kompetensi. */
  coreSignals: readonly string[]
}

export const ROLE_FAMILIES: readonly RoleFamily[] = [
  {
    id: 'accounting_finance',
    label: 'Akuntansi & Keuangan',
    aliases: [
      'accounting staff', 'staff accounting', 'staf akuntansi',
      'finance staff', 'staf keuangan', 'accountant', 'akuntan',
      'finance administration', 'administrasi keuangan',
      'account payable', 'accounts payable', 'account receivable',
    ],
    keywords: ['accounting', 'akuntansi', 'finance staff', 'staf keuangan', 'akuntan'],
    coreSignals: ['rekonsiliasi', 'penjurnalan', 'buku besar', 'kas kecil', 'laporan keuangan', 'pengarsipan keuangan'],
  },
  {
    id: 'data_bi',
    label: 'Data & BI',
    aliases: [
      'data analyst', 'analis data', 'data scientist', 'data engineer',
      'bi analyst', 'business intelligence', 'reporting analyst',
      'data specialist', 'data science', 'machine learning engineer',
    ],
    keywords: ['data analyst', 'analytics', 'business intelligence', 'data science'],
    coreSignals: ['sql', 'dashboard', 'visualisasi data', 'statistik', 'etl', 'reporting'],
  },
  {
    id: 'software_engineering',
    label: 'Software Engineering',
    aliases: [
      'software engineer', 'software developer', 'frontend developer',
      'backend developer', 'fullstack developer', 'full stack developer',
      'web developer', 'mobile developer', 'android developer', 'ios developer',
      'programmer', 'qa engineer', 'quality assurance engineer', 'software tester',
      'pengembang web',
    ],
    keywords: ['developer', 'programmer', 'frontend', 'backend', 'fullstack', 'software engineer'],
    coreSignals: ['code review', 'framework', 'api', 'unit test', 'git', 'deploy aplikasi'],
  },
  {
    id: 'ui_ux_design',
    label: 'UI/UX & Product Design',
    aliases: [
      'ui ux designer', 'ui/ux designer', 'ui designer', 'ux designer',
      'product designer', 'ux researcher', 'ui/ux researcher',
      'interaction designer', 'visual designer',
    ],
    keywords: ['ui/ux', 'ui ux', 'ux designer', 'ui designer', 'product designer', 'ux researcher'],
    coreSignals: ['figma', 'wireframe', 'prototype', 'usability testing', 'design system', 'user research'],
  },
  {
    id: 'security_ops',
    label: 'Security Ops (SOC)',
    aliases: [
      'security analyst', 'soc analyst', 'cybersecurity analyst',
      'cyber security analyst', 'security operations', 'information security analyst',
      'security engineer', 'pentester', 'penetration tester', 'ethical hacker',
    ],
    keywords: ['security analyst', 'soc', 'cybersecurity', 'pentest', 'security operations'],
    coreSignals: ['siem', 'incident response', 'triage alert', 'soc shift', 'threat hunting', 'hardening'],
  },
  {
    id: 'it_grc_audit',
    label: 'IT GRC / Audit / Risk',
    aliases: [
      'it auditor', 'it audit', 'grc analyst', 'it compliance',
      'it risk analyst', 'governance risk compliance', 'iso auditor',
      'it risk management', 'compliance officer it',
    ],
    keywords: ['grc', 'it audit', 'it compliance', 'it risk', 'governance risk compliance'],
    coreSignals: ['audit trail', 'kontrol internal', 'iso 27001', 'risk register', 'kepatuhan', 'temuan audit'],
  },
  {
    id: 'business_analyst_product',
    label: 'Business Analyst & Product',
    aliases: [
      'business analyst', 'analis bisnis', 'product manager', 'product owner',
      'manajer produk', 'project manager', 'manajer proyek', 'program manager',
      'scrum master', 'product specialist',
    ],
    keywords: ['business analyst', 'product owner', 'product manager', 'scrum master', 'project manager'],
    coreSignals: ['requirement', 'user story', 'proses bisnis', 'backlog', 'stakeholder', 'dokumen brd'],
  },
  {
    id: 'it_infra_support',
    label: 'IT Infra & Support',
    aliases: [
      'it support', 'helpdesk', 'technical support', 'sysadmin',
      'system administrator', 'administrator sistem', 'network engineer',
      'network administrator', 'it staff', 'it officer', 'it technician',
      'teknisi komputer', 'devops engineer', 'cloud engineer',
    ],
    keywords: ['it support', 'helpdesk', 'sysadmin', 'network engineer', 'infrastructure', 'devops'],
    coreSignals: ['server', 'jaringan', 'tiket keluhan', 'uptime', 'backup', 'instalasi sistem'],
  },
  {
    id: 'digital_marketing',
    label: 'Digital & Marketing',
    aliases: [
      'digital marketing', 'pemasaran digital', 'digital marketer',
      'social media specialist', 'social media officer', 'content writer',
      'penulis konten', 'copywriter', 'seo specialist', 'graphic designer',
      'desainer grafis', 'video editor', 'community manager',
    ],
    keywords: ['digital marketing', 'seo', 'social media', 'copywriter', 'content writer'],
    coreSignals: ['kampanye', 'engagement', 'ctr', 'konten', 'seo', 'iklan digital'],
  },
  {
    id: 'pr_communications',
    label: 'Public Relations & Komunikasi',
    aliases: [
      'public relations', 'pr specialist', 'pr officer', 'humas',
      'corporate communications', 'communications specialist',
      'media relations', 'event specialist', 'public relations social media specialist',
    ],
    keywords: ['public relations', 'humas', 'media partner', 'komunikasi krisis', 'press release'],
    coreSignals: ['media partner', 'publikasi', 'manajemen event', 'komunikasi krisis', 'kampanye', 'konten'],
  },
  {
    id: 'admin_operations',
    label: 'Admin & Operasional',
    aliases: [
      'admin', 'administrasi', 'staff admin', 'admin operasional',
      'data entry', 'general affairs', 'office staff', 'sekretaris',
      'customer service', 'administrative staff', 'operational staff',
    ],
    keywords: ['administrasi', 'admin operasional', 'data entry', 'customer service', 'general affairs'],
    coreSignals: ['penjadwalan', 'dokumen administrasi', 'pengarsipan', 'layanan pelanggan', 'inventaris kantor', 'koordinasi kegiatan'],
  },
]

/** Semua alias unik terurut — sumber data saran (autocomplete) di form. */
export function getRoleSuggestions(): string[] {
  return [...new Set(ROLE_FAMILIES.flatMap(family => family.aliases))].sort((a, b) => a.localeCompare(b))
}

export function normalizeRoleInput(input: string): string {
  return input
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{Letter}\p{Number}+#. ]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/**
 * L1 — match deterministik:
 * 1. input === alias (persis setelah normalisasi) → family.
 * 2. Skor: alias yang muncul sebagai frasa = 2 poin, kata kunci
 *    (word-boundary) = 1 poin. Family dengan skor unik tertinggi menang.
 *    Seri atau tanpa sinyal → null (naik ke L2/LLM, bukan ditebak).
 */
export function matchRoleFamilyAlias(input: string): RoleFamily | null {
  const normalized = normalizeRoleInput(input)
  if (!normalized) return null

  const exact = ROLE_FAMILIES.find(family => family.aliases.includes(normalized))
  if (exact) return exact

  let best: RoleFamily | null = null
  let bestScore = 0
  let tie = false

  for (const family of ROLE_FAMILIES) {
    let score = 0
    for (const alias of family.aliases) {
      if (normalized.includes(alias)) score += 2
    }
    for (const keyword of family.keywords) {
      if (new RegExp(`(?<![a-z0-9])${escapeRegExp(keyword)}(?![a-z0-9])`).test(normalized)) score += 1
    }
    if (score > bestScore) {
      best = family
      bestScore = score
      tie = false
    } else if (score === bestScore && score > 0) {
      tie = true
    }
  }

  if (!best || bestScore === 0 || tie) return null
  return best
}

export function roleFamilyById(id: string): RoleFamily | null {
  return ROLE_FAMILIES.find(family => family.id === id) ?? null
}
