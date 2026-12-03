import path from 'path'

import { readdir, stat } from 'fs/promises'

/**
 * Inventaris file yatim di storage (MODE DRY-RUN, READ-ONLY).
 *
 * Memindai direktori storage fisik dan membandingkannya dengan seluruh
 * referensi path di database. Tidak pernah menulis, mengubah, atau
 * menghapus file apa pun — hanya readdir + stat + SELECT.
 *
 * Pemakaian:
 *   tsx scripts/inventory-orphan-files.ts                 (laporan manusiawi)
 *   tsx scripts/inventory-orphan-files.ts --json          (JSON ke stdout)
 *   tsx scripts/inventory-orphan-files.ts --root <dir>    (root eksplisit, boleh diulang)
 */

export type Domain =
  | 'cv'
  | 'share-proofs'
  | 'campaign-proofs'
  | 'job-images'
  | 'training-images'
  | 'blog-images'
  | 'tryout-images'
  | 'resume-documents'
  | 'lainnya'

const KNOWN_DOMAIN_FOLDERS: readonly string[] = [
  'cv',
  'share-proofs',
  'campaign-proofs',
  'job-images',
  'training-images',
  'blog-images',
  'tryout-images',
  'resume-documents',
]

export interface PhysicalFile {
  absolutePath: string
  sizeBytes: number
}

export interface ReferencedEntry {
  domain: Domain
  originalPath: string
}

export interface OrphanDetail {
  domain: Domain
  relativePath: string
  sizeBytes: number
}

export interface MissingDetail {
  domain: Domain
  displayPath: string
  outsideScannedRoots: boolean
}

export interface DomainStat {
  dbReferences: number
  physicalFiles: number
  physicalBytes: number
  orphanFiles: number
  orphanBytes: number
  missingReferences: number
}

export interface ClassifyOutput {
  domains: Record<string, DomainStat>
  orphans: OrphanDetail[]
  missing: MissingDetail[]
  totals: {
    physicalFiles: number
    physicalBytes: number
    referencedPhysical: number
    orphanFiles: number
    orphanBytes: number
    missingReferences: number
    missingOutsideScannedRoots: number
  }
}

export interface InventoryReport {
  mode: 'dry-run'
  generatedAt: string
  scannedRoots: string[]
  totals: ClassifyOutput['totals']
  domains: Array<{ domain: string } & DomainStat>
  orphanDetails: OrphanDetail[]
  missingDetails: MissingDetail[]
}

export function parseArgs(argv: string[]): { json: boolean; roots: string[] } {
  const json = argv.includes('--json')
  const roots: string[] = []

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '--json') continue
    if (arg === '--root') {
      const value = argv[i + 1]
      if (!value || value.startsWith('--')) {
        throw new Error('Flag --root membutuhkan nilai direktori.')
      }
      roots.push(value)
      i++
      continue
    }
    throw new Error(`Argumen tidak dikenal: ${arg}. Gunakan --json atau --root <dir>.`)
  }

  return { json, roots }
}

/** Kunci pencocokan path: absolut, separator native, lowercase di Windows. */
export function normalizePathKey(value: string): string {
  const resolved = path.resolve(value)
  return process.platform === 'win32' ? resolved.toLowerCase() : resolved
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  const units = ['KB', 'MB', 'GB', 'TB']
  let value = bytes
  let unit = 'B'
  for (const next of units) {
    if (value < 1024) break
    value /= 1024
    unit = next
  }
  return `${value.toFixed(2)} ${unit}`
}

/** Rekursif tapi manual: readdir + stat saja, tidak ada operasi tulis/hapus. Symlink dilewati. */
export async function scanStorage(root: string): Promise<PhysicalFile[]> {
  const files: PhysicalFile[] = []
  const stack = [path.resolve(root)]

  while (stack.length > 0) {
    const dir = stack.pop()!
    let dirents
    try {
      dirents = await readdir(dir, { withFileTypes: true })
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') continue
      throw error
    }
    for (const dirent of dirents) {
      const full = path.join(dir, dirent.name)
      if (dirent.isDirectory()) {
        stack.push(full)
        continue
      }
      if (!dirent.isFile()) continue
      const info = await stat(full).catch((error: NodeJS.ErrnoException) => {
        if (error.code === 'ENOENT') return null
        throw error
      })
      if (info) files.push({ absolutePath: full, sizeBytes: info.size })
    }
  }

  return files
}

function dedupeRoots(candidates: string[]): string[] {
  const seen = new Set<string>()
  const result: string[] = []
  for (const candidate of candidates) {
    const key = normalizePathKey(candidate)
    if (seen.has(key)) continue
    seen.add(key)
    result.push(candidate)
  }
  return result
}

/** Root eksplisit wajib ada; root otomatis dilewati diam-diam bila tidak ada. */
export async function resolveRoots(rootsArg: string[]): Promise<string[]> {
  if (rootsArg.length > 0) {
    const resolved = rootsArg.map(root => path.resolve(root))
    for (const root of resolved) {
      const info = await stat(root).catch(() => null)
      if (!info || !info.isDirectory()) {
        throw new Error(`Root dari --root tidak ditemukan atau bukan direktori: ${root}`)
      }
    }
    return dedupeRoots(resolved)
  }

  const envRoots = ['JOB_IMAGE_STORAGE_ROOT', 'TRAINING_IMAGE_STORAGE_ROOT', 'BLOG_IMAGE_STORAGE_ROOT', 'TRYOUT_IMAGE_STORAGE_ROOT']
    .map(name => process.env[name])
    .filter((value): value is string => Boolean(value))
    .map(value => path.resolve(value))

  const candidates = [
    path.resolve('/var/lib/langkahkarier/storage'),
    path.join(process.cwd(), '.local-data'),
    ...envRoots,
  ]

  const existing: string[] = []
  for (const candidate of dedupeRoots(candidates)) {
    const info = await stat(candidate).catch(() => null)
    if (info?.isDirectory()) existing.push(candidate)
  }

  if (existing.length === 0) {
    throw new Error('Tidak ada direktori storage yang ditemukan. Berikan --root <dir> atau set env storage.')
  }
  return existing
}

export function resolveTryoutRoot(): string {
  return path.resolve(
    process.env.TRYOUT_IMAGE_STORAGE_ROOT
      ?? (process.platform === 'win32'
        ? path.join(process.cwd(), '.local-data', 'tryout-images')
        : '/var/lib/langkahkarier/storage/tryout-images'),
  )
}

function isKnownDomain(value: string): value is Domain {
  return (KNOWN_DOMAIN_FOLDERS as readonly string[]).includes(value)
}

function isUnderRootKey(key: string, rootKey: string): boolean {
  const rel = path.relative(rootKey, key)
  return rel !== '' && !rel.startsWith('..') && !path.isAbsolute(rel)
}

function deriveDomain(absolutePath: string, roots: string[]): Domain {
  const key = normalizePathKey(absolutePath)
  for (const root of roots) {
    if (!isUnderRootKey(key, normalizePathKey(root))) continue
    const rel = path.relative(normalizePathKey(root), key)
    const firstSegment = rel.split(path.sep)[0]
    if (isKnownDomain(firstSegment)) return firstSegment
    if (isKnownDomain(path.basename(root))) return path.basename(root) as Domain
    return 'lainnya'
  }
  return 'lainnya'
}

function relativeToRoot(absolutePath: string, roots: string[]): string {
  const key = normalizePathKey(absolutePath)
  for (const root of roots) {
    if (!isUnderRootKey(key, normalizePathKey(root))) continue
    return path.relative(root, absolutePath)
  }
  return absolutePath
}

function emptyDomainStat(): DomainStat {
  return { dbReferences: 0, physicalFiles: 0, physicalBytes: 0, orphanFiles: 0, orphanBytes: 0, missingReferences: 0 }
}

export function classifyFiles(input: {
  physical: PhysicalFile[]
  referenced: ReferencedEntry[]
  tryoutIds: string[]
  tryoutRoot: string
  roots: string[]
}): ClassifyOutput {
  const { physical, referenced, tryoutIds, tryoutRoot, roots } = input
  const domains: Record<string, DomainStat> = {}
  const statFor = (domain: Domain): DomainStat => {
    domains[domain] ??= emptyDomainStat()
    return domains[domain]
  }

  const physicalKeys = new Set<string>()
  for (const file of physical) {
    physicalKeys.add(normalizePathKey(file.absolutePath))
    const domainStat = statFor(deriveDomain(file.absolutePath, roots))
    domainStat.physicalFiles += 1
    domainStat.physicalBytes += file.sizeBytes
  }

  const referencedKeys = new Set<string>()
  for (const entry of referenced) {
    statFor(entry.domain).dbReferences += 1
    referencedKeys.add(normalizePathKey(entry.originalPath))
  }

  const tryoutRootKey = normalizePathKey(tryoutRoot)
  const tryoutIdSet = new Set(tryoutIds.map(id => id.toLowerCase()))
  statFor('tryout-images').dbReferences += tryoutIdSet.size

  const orphans: OrphanDetail[] = []
  let referencedPhysical = 0
  for (const file of physical) {
    const key = normalizePathKey(file.absolutePath)
    const tryoutMatch = isUnderRootKey(key, tryoutRootKey)
      && tryoutIdSet.has(path.basename(file.absolutePath).toLowerCase())
    if (referencedKeys.has(key) || tryoutMatch) {
      referencedPhysical += 1
      continue
    }
    const domain = deriveDomain(file.absolutePath, roots)
    const detail: OrphanDetail = {
      domain,
      relativePath: relativeToRoot(file.absolutePath, roots),
      sizeBytes: file.sizeBytes,
    }
    orphans.push(detail)
    const domainStat = statFor(domain)
    domainStat.orphanFiles += 1
    domainStat.orphanBytes += detail.sizeBytes
  }
  orphans.sort((a, b) => a.relativePath.localeCompare(b.relativePath))

  const missing: MissingDetail[] = []
  for (const entry of referenced) {
    if (physicalKeys.has(normalizePathKey(entry.originalPath))) continue
    const key = normalizePathKey(entry.originalPath)
    missing.push({
      domain: entry.domain,
      displayPath: relativeToRoot(entry.originalPath, roots),
      outsideScannedRoots: !isUnderAnyRoot(key, roots),
    })
    statFor(entry.domain).missingReferences += 1
  }
  for (const id of tryoutIdSet) {
    const imagePath = path.join(tryoutRoot, id)
    if (physicalKeys.has(normalizePathKey(imagePath))) continue
    const key = normalizePathKey(imagePath)
    missing.push({
      domain: 'tryout-images',
      displayPath: relativeToRoot(imagePath, roots),
      outsideScannedRoots: !isUnderAnyRoot(key, roots),
    })
    statFor('tryout-images').missingReferences += 1
  }
  missing.sort((a, b) => a.displayPath.localeCompare(b.displayPath))

  const physicalBytes = physical.reduce((sum, file) => sum + file.sizeBytes, 0)
  const orphanBytes = orphans.reduce((sum, file) => sum + file.sizeBytes, 0)
  const missingOutsideScannedRoots = missing.filter(item => item.outsideScannedRoots).length

  return {
    domains,
    orphans,
    missing,
    totals: {
      physicalFiles: physical.length,
      physicalBytes,
      referencedPhysical,
      orphanFiles: orphans.length,
      orphanBytes,
      missingReferences: missing.length,
      missingOutsideScannedRoots,
    },
  }
}

function isUnderAnyRoot(key: string, roots: string[]): boolean {
  return roots.some(root => isUnderRootKey(key, normalizePathKey(root)))
}

export function buildReport(input: {
  roots: string[]
  classified: ClassifyOutput
}): InventoryReport {
  const domainRows = Object.entries(input.classified.domains)
    .map(([domain, stat]) => ({ domain, ...stat }))
    .sort((a, b) => a.domain.localeCompare(b.domain))

  return {
    mode: 'dry-run',
    generatedAt: new Date().toISOString(),
    scannedRoots: input.roots,
    totals: input.classified.totals,
    domains: domainRows,
    orphanDetails: input.classified.orphans,
    missingDetails: input.classified.missing,
  }
}

function printHuman(report: InventoryReport): void {
  const lines: string[] = []
  lines.push('=== INVENTARIS FILE YATIM (MODE DRY-RUN, READ-ONLY) ===')
  lines.push(`Waktu: ${report.generatedAt}`)
  lines.push(`Root dipindai (${report.scannedRoots.length}):`)
  for (const root of report.scannedRoots) lines.push(`  - ${root}`)
  lines.push(`TOTAL FILE FISIK: ${report.totals.physicalFiles} (${formatBytes(report.totals.physicalBytes)})`)
  lines.push(`TOTAL TER-REFERENSI DB: ${report.totals.referencedPhysical}`)
  lines.push(`TOTAL FILE YATIM: ${report.totals.orphanFiles} (${formatBytes(report.totals.orphanBytes)})`)
  lines.push(
    `TOTAL REFERENSI HILANG: ${report.totals.missingReferences} (di luar root pindai: ${report.totals.missingOutsideScannedRoots})`,
  )
  lines.push('')
  lines.push('Per domain (db=referensi DB, fisik=file di disk, yatim=fisik tanpa referensi, hilang=referensi tanpa fisik):')
  for (const domain of report.domains) {
    lines.push(
      `  ${domain.domain}: db=${domain.dbReferences} fisik=${domain.physicalFiles} yatim=${domain.orphanFiles} (${formatBytes(domain.orphanBytes)}) hilang=${domain.missingReferences}`,
    )
  }
  lines.push('')
  lines.push(`Daftar file yatim (${report.orphanDetails.length}):`)
  for (const orphan of report.orphanDetails) {
    lines.push(`  - [${orphan.domain}] ${orphan.relativePath} (${formatBytes(orphan.sizeBytes)})`)
  }
  lines.push('')
  lines.push(`Daftar referensi hilang (${report.missingDetails.length}):`)
  for (const item of report.missingDetails) {
    const marker = item.outsideScannedRoots ? ' (di luar root pindai)' : ''
    lines.push(`  - [${item.domain}] ${item.displayPath}${marker}`)
  }
  console.info(lines.join('\n'))
}

async function collectDatabaseReferences(): Promise<{
  referenced: ReferencedEntry[]
  tryoutIds: string[]
  tryoutRoot: string
}> {
  // Dynamic import: '@/db' melempar error saat evaluasi bila DATABASE_URL
  // tidak ada — hanya disentuh saat skrip dieksekusi langsung, bukan saat
  // modul ini di-import oleh test.
  const { sql } = await import('@/db')

  const [cvRows, shareRows, campaignRows, jobRows, trainingRows, blogRows, docRows, tryoutRows] = await Promise.all([
    sql`select cv_storage_path as p from analyses where cv_storage_path is not null`,
    sql`select share_proof_path as p from analyses where share_proof_path is not null`,
    sql`select proof_path as p from campaign_reward_claims where proof_path is not null`,
    sql`select description_image_path as p from jobs where description_image_path is not null`,
    sql`select image_path as p from training_programs where image_path is not null`,
    sql`select cover_image_path as p from blog_articles where cover_image_path is not null`,
    sql`select storage_path as p from resume_documents where storage_path is not null`,
    sql`select question_image_id as q, explanation_image_id as e from tryout_questions where question_image_id is not null or explanation_image_id is not null`,
  ]) as unknown as Array<Array<Record<string, unknown>>>

  const referenced: ReferencedEntry[] = []
  const pushPaths = (domain: Domain, rows: Array<Record<string, unknown>>) => {
    for (const row of rows) {
      const value = typeof row.p === 'string' ? row.p.trim() : ''
      if (value) referenced.push({ domain, originalPath: value })
    }
  }
  pushPaths('cv', cvRows)
  pushPaths('share-proofs', shareRows)
  pushPaths('campaign-proofs', campaignRows)
  pushPaths('job-images', jobRows)
  pushPaths('training-images', trainingRows)
  pushPaths('blog-images', blogRows)
  pushPaths('resume-documents', docRows)

  const tryoutIds: string[] = []
  for (const row of tryoutRows) {
    for (const value of [row.q, row.e]) {
      if (typeof value === 'string' && value.trim()) tryoutIds.push(value.trim())
    }
  }

  return { referenced, tryoutIds, tryoutRoot: resolveTryoutRoot() }
}

async function main(): Promise<void> {
  const { sql } = await import('@/db')
  try {
    const args = parseArgs(process.argv.slice(2))
    const roots = await resolveRoots(args.roots)

    const physical: PhysicalFile[] = []
    for (const root of roots) {
      physical.push(...(await scanStorage(root)))
    }

    const { referenced, tryoutIds, tryoutRoot } = await collectDatabaseReferences()
    const classified = classifyFiles({ physical, referenced, tryoutIds, tryoutRoot, roots })
    const report = buildReport({ roots, classified })

    if (args.json) {
      console.info(JSON.stringify(report, null, 2))
      return
    }
    printHuman(report)
  } finally {
    await sql.end()
  }
}

const isDirectRun = path.basename(process.argv[1] ?? '') === 'inventory-orphan-files.ts'

if (isDirectRun) {
  main().catch((error) => {
    console.error(
      'INVENTORY_ORPHAN_FILES_FAILED',
      error instanceof Error ? error.message : error,
    )
    process.exitCode = 1
  })
}
