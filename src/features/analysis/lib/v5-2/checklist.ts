import type { GlobalCvAnalysisV52, V52EntryAssessment, V52UserAction } from '../../schemas/analysis-v5-2.schema'
import type { ResolvedV5ChecklistItem } from '../v5-checklist'
import { actionDisplayTitle, entryDisplayLabel } from './planner'

/**
 * Todolist Kesiapan CV untuk hasil V5.2 (master Bagian 24).
 * - Perlu Kamu Bereskan: tindakan utama, Perbaikan kecil, dan cek dokumen yang belum lulus.
 * - Sudah Siap di CV Ini: cek dokumen yang lulus dan ringkasan pengalaman yang sudah jelas.
 * itemKey stabil per kode temuan, jadi sinkron ulang tidak membuat item dobel.
 */

/** 1 cek dokumen + 3 tindakan + 5 perbaikan kecil + 1 ringkasan. */
const MAX_ITEMS = 10

const EFFORT_BY_TYPE: Record<V52UserAction['type'], string> = {
  tidy: 'Cepat · 10 menit',
  clarify: '15–20 menit',
  strengthen: '15–20 menit',
  complete: 'Cepat · 5 menit',
  align: '15 menit',
}

export function v52ActionAnchor(actionId: string): string {
  return `aksi-${actionId.replace(/[^a-z0-9_-]/gi, '-')}`
}

export function v52EntryAnchor(entryId: string): string {
  return `entry-${entryId.replace(/[^a-z0-9_-]/gi, '-')}`
}

export function v52DraftAnchor(entryId: string): string {
  return `draf-${entryId.replace(/[^a-z0-9_-]/gi, '-')}`
}

/** Teks kebutuhan posisi tanpa tanda baca akhir, supaya rapi saat diberi status. */
export function requirementText(text: string): string {
  return text.trim().replace(/[.;:,]+$/, '')
}

/** Label bukti kebutuhan posisi. Hasil lama belum punya evidenceLabels, jadi dicari dari entry. */
export function requirementEvidence(
  req: { evidenceEntryIds: readonly string[]; evidenceLabels?: readonly string[] },
  entryById: ReadonlyMap<string, Pick<V52EntryAssessment, 'label' | 'organization'>>,
): string[] {
  if (req.evidenceLabels && req.evidenceLabels.length > 0) return [...req.evidenceLabels]
  return req.evidenceEntryIds
    .map((id) => entryById.get(id))
    .filter((entry): entry is Pick<V52EntryAssessment, 'label' | 'organization'> => Boolean(entry))
    .map(entryDisplayLabel)
}

function clip(text: string, max: number): string {
  const clean = text.trim()
  return clean.length <= max ? clean : `${clean.slice(0, max - 1).trimEnd()}…`
}

function todoTitle(base: string, targetRole: string): string {
  const suffix = targetRole.trim() ? ` (${targetRole.trim()})` : ''
  return clip(`${base}${suffix}`, 200)
}

export function buildV52ChecklistItems(result: GlobalCvAnalysisV52): ResolvedV5ChecklistItem[] {
  const targetRole = result.candidateContext.targetRole
  const parseCritical = result.findings.some((f) => f.category === 'parse' && f.severity === 'critical')
  const documentOk = result.documentHealth.readable && !parseCritical
  const items: ResolvedV5ChecklistItem[] = []

  // Cek dokumen hanya jadi item terpisah bila tidak sudah diwakili tindakan parse.
  const parseAction = result.priorities.some((a) => a.findingCodes.includes('poor_parse_order'))
  if (!parseAction) {
    items.push({
      itemKey: 'document_readable',
      label: 'Isi CV terbaca utuh oleh sistem',
      todoTitle: todoTitle('Pastikan isi CV terbaca utuh oleh sistem', targetRole),
      done: documentOk,
      priorityTier: 'P0',
      effortLabel: 'Cepat · 10 menit',
      targetAnchor: '#kondisi-cv',
      helper: 'Ekspor ulang CV ke PDF berbasis teks bila ada bagian yang tidak terbaca.',
    })
  }

  if (result.priorityTable.length > 0) {
    const anchorForCategory = (cat: string): string => {
      if (['header', 'privacy', 'contact_format', 'profile', 'structure', 'timeline'].includes(cat)) return '#bagian-cv'
      if (cat === 'role_gap' || cat === 'missing_proven_skill') return '#kecocokan'
      if (cat === 'weak_result') return '#arc-terfokus'
      return '#kondisi-cv'
    }
    for (const row of result.priorityTable) {
      items.push({
        itemKey: `prio:${row.order}:${row.category}`.slice(0, 80),
        label: clip(row.fix, 240),
        todoTitle: todoTitle(row.fix, targetRole),
        done: false,
        priorityTier: row.priority === 'high' ? 'P1' : row.priority === 'medium' ? 'P2' : 'P3',
        effortLabel: row.priority === 'high' ? 'Prioritas Tinggi' : row.priority === 'medium' ? 'Prioritas Sedang' : 'Cepat · Rapikan',
        targetAnchor: anchorForCategory(row.category),
        helper: clip(row.reason, 240),
      })
    }
  } else {
    for (const action of result.priorities) {
      const critical = result.findings.some((f) => action.findingCodes.includes(f.code) && f.severity === 'critical')
      const title = actionDisplayTitle(action.title)
      items.push({
        itemKey: action.id.slice(0, 80),
        label: clip(title, 240),
        todoTitle: todoTitle(title, targetRole),
        done: false,
        priorityTier: critical ? 'P0' : 'P1',
        effortLabel: EFFORT_BY_TYPE[action.type],
        targetAnchor: `#${v52ActionAnchor(action.id)}`,
        helper: clip(action.instruction, 240),
      })
    }

    for (const fix of result.minorFixes ?? []) {
      items.push({
        itemKey: `minor:${fix.code}`.slice(0, 80),
        label: clip(fix.text, 240),
        todoTitle: todoTitle(fix.text, targetRole),
        done: false,
        priorityTier: 'P2',
        effortLabel: 'Cepat · 5 menit',
        targetAnchor: '#perbaikan-kecil',
        helper: 'Perbaikan kecil yang membuat CV lebih lengkap.',
      })
    }
  }

  const { clear, activityEntries } = result.evidenceSummary
  if (clear > 0) {
    const label = `${clear} dari ${activityEntries} pengalaman sudah jelas kontribusinya`
    items.push({
      itemKey: 'entries_clear',
      label,
      todoTitle: todoTitle(label, targetRole),
      done: true,
      priorityTier: 'P2',
      effortLabel: 'Sudah siap',
      targetAnchor: '#kondisi-cv',
      helper: 'Aksi, hasil, dan konteks pengalaman ini sudah terlihat.',
    })
  }

  return items.slice(0, MAX_ITEMS)
}