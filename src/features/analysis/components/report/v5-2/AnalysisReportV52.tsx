import { AlertTriangleIcon, CheckCircle2Icon, ListChecksIcon, WandSparklesIcon } from 'lucide-react'
// Ikon bertema: ikon terang di tema biasa, ikon Halloween di tema Halloween (lihat theme-icons.ts).
import { CompassIcon, FileTextIcon, SparklesIcon } from '@/components/ui/theme-icons'

import { CV_STATUS_LABEL, formatEvidenceSummary } from '../../../lib/v5-2/assessment'
import { buildV52ChecklistItems, requirementEvidence, requirementText, v52ActionAnchor, v52DraftAnchor, v52EntryAnchor } from '../../../lib/v5-2/checklist'
import { isVerbatimInSource } from '../../../lib/v5-2/deterministic-audits'
import { ACTION_TYPE_LABEL, actionDisplayTitle, cleanHrConclusion, entryDisplayLabel, stripStrengthEvidencePrefix } from '../../../lib/v5-2/planner'
import type {
  GlobalCvAnalysisV52,
  V52CvStatus,
  V52EntryAssessment,
  V52EntryCritique,
  V52ProfileDraft,
  V52SafeDraft,
} from '../../../schemas/analysis-v5-2.schema'
import { CopyRevisionButton } from '../v4/CopyRevisionButton'
import { ReadinessTodoSectionV5 } from '../v5/ReadinessTodoSectionV5'
import { FocusedRewriteTabs } from './FocusedRewriteTabs'

const STATUS_TONE: Record<V52CvStatus, string> = {
  strong_and_ready: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  strong_needs_polish: 'border-sky-200 bg-sky-50 text-sky-800',
  needs_focused_revision: 'border-amber-200 bg-amber-50 text-amber-800',
  needs_major_revision: 'border-rose-200 bg-rose-50 text-rose-800',
  document_issue: 'border-rose-200 bg-rose-50 text-rose-800',
}

const CLARITY: Record<V52EntryAssessment['evidenceClarity'], { label: string; tone: string }> = {
  clear: { label: 'Jelas', tone: 'border-emerald-200 bg-emerald-50 text-emerald-800' },
  partial: { label: 'Sebagian jelas', tone: 'border-amber-200 bg-amber-50 text-amber-800' },
  unclear: { label: 'Belum jelas', tone: 'border-rose-200 bg-rose-50 text-rose-800' },
}

const ENTRY_TYPE_LABEL: Record<V52EntryAssessment['entryType'], string> = {
  work: 'Kerja',
  internship: 'Magang',
  project: 'Proyek',
  organization: 'Organisasi',
  research: 'Penelitian',
  volunteer: 'Relawan',
  award: 'Penghargaan',
}

const MATCH: Record<string, { label: string; tone: string }> = {
  proven: { label: 'Terbukti', tone: 'text-emerald-700' },
  related: { label: 'Terkait', tone: 'text-sky-700' },
  not_shown: { label: 'Belum terlihat', tone: 'text-amber-700' },
  cannot_assess: { label: 'Belum bisa dinilai', tone: 'text-neutral-500' },
}

const HIGHLIGHT_LABEL: Record<V52SafeDraft['highlights'][number]['reason'], string> = {
  terminology_equivalent: 'Padanan istilah',
  reasonable_inference: 'Kesimpulan wajar',
  role_level: 'Tingkat peran',
  goal_as_result: 'Tujuan ditulis sebagai hasil',
  new_entity: 'Nama baru',
}

const RESULT_TYPE_LABEL: Record<string, string> = {
  output: 'Hasil kerja',
  outcome: 'Dampak langsung',
  impact: 'Dampak lebih luas',
  recognition: 'Pengakuan',
  learning: 'Pembelajaran',
}

const ACTION_LABEL_ID: Record<string, string> = {
  jelas: 'Jelas',
  sebagian: 'Sebagian',
  tidak_ada: 'Tidak ada',
}

const CONTEXT_LABEL_ID: Record<string, string> = {
  kuat: 'Kuat',
  sebagian: 'Sebagian',
  tidak_ada: 'Tidak ada',
}

const card = 'rounded-2xl border border-neutral-200 bg-white p-6'
const heading = 'text-sm font-bold uppercase tracking-wide text-neutral-700'

function entryTitle(entry: V52EntryAssessment): string {
  return [entry.label, entry.organization].filter(Boolean).join(' — ')
}

function arcStatusChips(entry: V52EntryAssessment): Array<{ key: string; label: string; ok: boolean }> {
  const hasAction = entry.arc.action.status === 'clear'
  const hasResult = entry.arc.results.some((r) => r.type !== 'learning')
  const hasContext = entry.arc.context.status === 'clear'
  return [
    { key: 'A', label: hasAction ? 'Aksi jelas' : 'Aksi perlu diperjelas', ok: hasAction },
    { key: 'R', label: hasResult ? 'Hasil ada' : 'Hasil belum terlihat', ok: hasResult },
    { key: 'C', label: hasContext ? 'Konteks jelas' : 'Konteks perlu dilengkapi', ok: hasContext },
  ]
}

function ProfileDraftBox({ profileDraft }: { profileDraft: V52ProfileDraft }) {
  return (
    <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/40 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-bold uppercase tracking-wide text-emerald-900">
          Contoh Ringkasan Profil Baru (3 Kalimat)
        </p>
        <span
          className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${
            profileDraft.status === 'ready'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-amber-200 bg-amber-50 text-amber-800'
          }`}
        >
          {profileDraft.status === 'ready' ? 'Siap salin' : 'Periksa dulu'}
        </span>
      </div>
      {profileDraft.beforeText.trim() && (
        <details className="mt-2 rounded-lg border border-neutral-200 bg-white/80 px-3 py-2 text-xs text-neutral-600">
          <summary className="cursor-pointer font-semibold text-neutral-700">Lihat profil asli di CV-mu</summary>
          <p className="mt-1.5 leading-relaxed">{profileDraft.beforeText}</p>
        </details>
      )}
      <p className="mt-2.5 rounded-lg border border-emerald-200/80 bg-white p-3 text-sm leading-relaxed text-neutral-900">
        {profileDraft.afterText}
      </p>
      {profileDraft.improvementNote && (
        <p className="mt-2 rounded-lg bg-white/70 px-3 py-2 text-xs leading-relaxed text-emerald-900">
          <strong>Kenapa versi ini lebih kuat:</strong> {profileDraft.improvementNote}
        </p>
      )}
      {profileDraft.highlights.length > 0 && (
        <ul className="mt-2 space-y-1 rounded-lg bg-amber-50 p-2.5 text-xs text-amber-900">
          {profileDraft.highlights.map((h, i) => (
            <li key={i}>
              <strong>{HIGHLIGHT_LABEL[h.reason]}:</strong> &ldquo;{h.text}&rdquo;. {h.note}
            </li>
          ))}
        </ul>
      )}
      <div className="mt-2.5">
        <CopyRevisionButton text={profileDraft.afterText} />
      </div>
    </div>
  )
}

const ASPECT_TONE: Record<string, { label: string; tone: string }> = {
  kuat: { label: 'Kuat', tone: 'border-emerald-200 bg-emerald-50 text-emerald-800' },
  cukup: { label: 'Cukup', tone: 'border-sky-200 bg-sky-50 text-sky-800' },
  perlu_diperbaiki: { label: 'Perlu diperbaiki', tone: 'border-amber-200 bg-amber-50 text-amber-800' },
  perlu_diverifikasi: { label: 'Perlu diverifikasi', tone: 'border-orange-200 bg-orange-50 text-orange-800' },
  belum_ada: { label: 'Belum ada', tone: 'border-rose-200 bg-rose-50 text-rose-800' },
}

const PRIORITY_BADGE: Record<'high' | 'medium' | 'low', { label: string; tone: string }> = {
  high: { label: 'Tinggi', tone: 'border-rose-200 bg-rose-50 text-rose-800' },
  medium: { label: 'Sedang', tone: 'border-amber-200 bg-amber-50 text-amber-800' },
  low: { label: 'Rendah', tone: 'border-neutral-200 bg-neutral-100 text-neutral-700' },
}

const RESULT_LEVEL_LABEL: Record<string, string> = {
  tidak_ada: 'Tidak ada',
  tujuan: 'Tujuan (bukan hasil)',
  output: 'Output',
  outcome: 'Outcome',
  dampak: 'Dampak',
}

const SCREENING_TONE: Record<string, string> = {
  ready: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  shortlist_after_revision: 'border-sky-200 bg-sky-50 text-sky-800',
  needs_substantive_fix: 'border-amber-200 bg-amber-50 text-amber-800',
  needs_restructure: 'border-rose-200 bg-rose-50 text-rose-800',
}

function SeniorHrArcReportView({
  result,
  analysisId,
  interactiveTodos,
}: {
  result: GlobalCvAnalysisV52
  analysisId: string
  interactiveTodos: boolean
}) {
  const decision = result.screeningDecision!
  const checklist = buildV52ChecklistItems(result)
  const entryById = new Map(result.entries.map((entry) => [entry.entryId, entry]))
  const sa = result.sectionAudits
  const timelineAnomalies = result.timelineAudit.filter((t) => t.kind !== 'normal')

  return (
    <div className="space-y-6">
      {/* Sticky Mini-TOC (6 Bagian Eksekutif HR) */}
      <nav aria-label="Navigasi bagian laporan" className="sticky top-16 z-10 hidden flex-wrap gap-3 rounded-xl border border-neutral-200 bg-white/95 px-4 py-2.5 text-xs font-semibold text-neutral-600 shadow-xs backdrop-blur-xs lg:flex">
        <a href="#kondisi-cv" className="hover:text-brand-700">1. Ringkasan</a>
        <a href="#kecocokan" className="hover:text-brand-700">2. Kecocokan</a>
        <a href="#bagian-cv" className="hover:text-brand-700">3. Bagian CV</a>
        <a href="#arc-terfokus" className="hover:text-brand-700">4. Bedah ARC</a>
        <a href="#interview" className="hover:text-brand-700">5. Interview</a>
        <a href="#checklist" className="hover:text-brand-700">6. Rencana Aksi</a>
      </nav>

      {/* 1. Ringkasan Eksekutif & Peta 6 Indikator */}
      <section id="kondisi-cv" className={`scroll-mt-28 ${card} space-y-4`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <SparklesIcon className="h-4 w-4 text-brand-600" />
            <p className="text-xs font-bold uppercase tracking-wide text-neutral-500">
              Sudut Pandang Senior HR · {result.candidateContext.targetRole}
            </p>
          </div>
          <span className={`rounded-full border px-3 py-1 text-xs font-bold ${SCREENING_TONE[decision.status] ?? SCREENING_TONE.shortlist_after_revision}`}>
            {decision.headline}
          </span>
        </div>
        <div>
          <h2 className="text-lg font-bold text-neutral-900">1. Ringkasan Eksekutif: {decision.headline}</h2>
          <p className="mt-1.5 text-sm leading-relaxed text-neutral-800">{decision.summary}</p>
        </div>

        <div className="rounded-xl border border-brand-200/70 bg-brand-50/40 p-3.5">
          <p className="text-xs font-bold uppercase tracking-wide text-brand-800">Kesimpulan HR</p>
          <p className="mt-1 text-sm leading-relaxed text-neutral-800">{cleanHrConclusion(decision.conclusion)}</p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/30 p-3.5 text-sm">
            <p className="text-xs font-bold uppercase tracking-wide text-emerald-900">Modal Terkuat di CV</p>
            {result.strengthGroups.length > 0 ? (
              <ul className="mt-1.5 space-y-2 text-xs text-neutral-800">
                {result.strengthGroups.slice(0, 3).map((g, i) => (
                  <li key={i}>
                    <p className="font-semibold text-emerald-950">{g.title}</p>
                    <p className="mt-0.5 leading-relaxed text-neutral-700">{stripStrengthEvidencePrefix(g.bullets[0] || g.summary)}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <ul className="mt-1.5 space-y-1.5 text-xs leading-relaxed text-neutral-800">
                {result.strengths.slice(0, 3).map((s, i) => <li key={i}>• {s.text}</li>)}
              </ul>
            )}
          </div>
          <div className="rounded-xl border border-amber-200/80 bg-amber-50/40 p-3.5 text-sm">
            <p className="text-xs font-bold uppercase tracking-wide text-amber-900">Penahan Utama</p>
            {decision.blockingFactors.length > 0 ? (
              <ol className="mt-1.5 list-decimal space-y-1.5 pl-4 text-xs leading-relaxed text-neutral-800">
                {decision.blockingFactors.map((f, i) => <li key={i}>{f}</li>)}
              </ol>
            ) : (
              <p className="mt-1.5 text-xs text-neutral-700">Tidak ada faktor penahan besar; rapikan detail sebelum mengirim.</p>
            )}
          </div>
        </div>

        {result.aspectSummary.length > 0 && (
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-neutral-500">Peta {result.aspectSummary.length} Indikator</p>
            <div className="mt-2 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {result.aspectSummary.map((row, i) => {
                const st = ASPECT_TONE[row.status] ?? ASPECT_TONE.cukup!
                return (
                  <div key={i} className="rounded-xl border border-neutral-200 bg-neutral-50/50 p-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-neutral-900">{row.aspect}</span>
                      <span className={`whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-bold ${st.tone}`}>{st.label}</span>
                    </div>
                    <p className="mt-1.5 text-neutral-700">{row.note}</p>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {decision.isConditionalWithoutJd && (
          <p className="text-xs text-neutral-500">
            Catatan: Karena tidak ada deskripsi lowongan spesifik, penilaian ini bersifat umum dan perlu disesuaikan lagi untuk setiap lowongan.
          </p>
        )}
        {result.documentHealth.warnings.length > 0 && (
          <ul className="space-y-1 text-xs text-amber-800">
            {result.documentHealth.warnings.map((w, i) => (
              <li key={i} className="flex items-start gap-2">
                <AlertTriangleIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{w}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* 2. Kecocokan Posisi Target (Terukur) */}
      {result.roleFit && !result.roleFit.tooBroad && result.roleFit.requirements.length > 0 && (() => {
        const reqs = result.roleFit.requirements
        const provenCnt = reqs.filter((r) => r.match === 'proven').length
        const relatedCnt = reqs.filter((r) => r.match === 'related').length
        const notShownCnt = reqs.filter((r) => r.match === 'not_shown').length
        return (
          <section id="kecocokan" className={`scroll-mt-28 ${card}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CompassIcon className="h-4 w-4 text-brand-600" />
                <h3 className={heading}>2. Kecocokan dengan Posisi {result.roleFit.targetRole}</h3>
              </div>
              <span className="rounded-full border border-neutral-200 bg-neutral-50 px-3 py-0.5 text-xs font-semibold text-neutral-700">
                {provenCnt} Terbukti · {relatedCnt} Terkait · {notShownCnt} Belum Ada (dari {reqs.length})
              </span>
            </div>
            <p className="mt-1 text-xs text-neutral-500">
              {result.roleFit.source === 'job_description'
                ? 'Dinilai terhadap deskripsi lowongan yang kamu lampirkan.'
                : 'Berdasarkan kebutuhan umum posisi ini. Sesuaikan kembali istilahnya saat melamar ke lowongan spesifik.'}
            </p>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-neutral-200 text-xs font-bold uppercase text-neutral-500">
                    <th className="py-2 pr-3">Kebutuhan Posisi</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2">Bukti &amp; Cara Menutup Celah</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {reqs.map((req) => {
                    const match = MATCH[req.match] ?? MATCH.cannot_assess!
                    const evidence = requirementEvidence(req, entryById)
                    return (
                      <tr key={req.id} className="align-top">
                        <td className="py-2.5 pr-3 text-neutral-900">{requirementText(req.text)}</td>
                        <td className="py-2.5 pr-3">
                          <span className={`whitespace-nowrap text-xs font-bold ${match.tone}`}>{match.label}</span>
                        </td>
                        <td className="py-2.5 text-xs text-neutral-700">
                          {req.evidenceNote?.trim() ? (
                            <p className="font-medium leading-relaxed text-neutral-900">{req.evidenceNote.trim()}</p>
                          ) : (
                            evidence.length > 0 && <p className="font-medium leading-relaxed text-neutral-900">Bukti: {evidence.join(' · ')}</p>
                          )}
                          {req.tip && <p className="mt-0.5 text-sky-800">{req.tip}</p>}
                          {!req.evidenceNote?.trim() && evidence.length === 0 && !req.tip && (req.match === 'proven' ? 'Pertahankan' : '—')}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )
      })()}

      {/* 3. Audit Cepat Dokumen & Linimasa */}
      <section id="bagian-cv" className={`scroll-mt-28 ${card} space-y-5`}>
        <h3 className={heading}>3. Audit Cepat Dokumen &amp; Linimasa</h3>
        {sa?.header && (
          <div className="rounded-xl border border-neutral-200 p-4 text-sm">
            <div className="flex items-center justify-between gap-2">
              <h4 className="font-bold text-neutral-900">3.1 Header &amp; Kontak</h4>
              <span className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${PRIORITY_BADGE[sa.header.priority].tone}`}>
                Prioritas {PRIORITY_BADGE[sa.header.priority].label}
              </span>
            </div>
            {sa.header.issues.length === 0 && sa.header.fixes.length === 0 ? (
              <p className="mt-1.5 text-xs font-medium text-emerald-700">✓ Nama, kontak, dan format header sudah rapi.</p>
            ) : (
              <>
                {sa.header.issues.length > 0 && (
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-neutral-700">
                    {sa.header.issues.map((item, i) => <li key={i}>{item}</li>)}
                  </ul>
                )}
                {sa.header.fixes.length > 0 && (
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-brand-800">
                    {sa.header.fixes.map((item, i) => <li key={i}>{item}</li>)}
                  </ul>
                )}
                {sa.header.exampleBlock && (
                  <pre className="mt-2 whitespace-pre-wrap rounded-lg bg-neutral-50 p-3 text-xs text-neutral-800">{sa.header.exampleBlock}</pre>
                )}
              </>
            )}
          </div>
        )}

        {sa?.profile && (
          <div className="rounded-xl border border-neutral-200 p-4 text-sm">
            <div className="flex items-center justify-between gap-2">
              <h4 className="font-bold text-neutral-900">3.2 Ringkasan Profil</h4>
              <span className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${PRIORITY_BADGE[sa.profile.priority].tone}`}>
                Prioritas {PRIORITY_BADGE[sa.profile.priority].label}
              </span>
            </div>
            {sa.profile.unverifiedClaims.map((claim, i) => (
              <div key={i} className="mt-2.5 rounded-lg border border-orange-200 bg-orange-50/50 p-3 text-xs">
                <p className="font-bold text-orange-950">Klaim perlu diverifikasi: &ldquo;{claim.quote}&rdquo;</p>
                <p className="mt-1 text-neutral-800">{claim.issue}</p>
                <p className="mt-1 text-emerald-900"><strong>Jika pernah dikerjakan:</strong> {claim.ifTrueAction}</p>
                <p className="mt-0.5 text-rose-900"><strong>Jika belum pernah:</strong> {claim.ifFalseAction}</p>
              </div>
            ))}
            {sa.profile.actionNotes.length > 0 && (
              <ul className="mt-2 list-disc space-y-1 pl-5 text-neutral-700">
                {sa.profile.actionNotes.map((n, i) => <li key={i}>{n}</li>)}
              </ul>
            )}
            {result.profileDraft && <ProfileDraftBox profileDraft={result.profileDraft} />}
          </div>
        )}

        {sa && sa.skillGroups.length > 0 && (
          <div className="rounded-xl border border-neutral-200 p-4 text-sm">
            <h4 className="font-bold text-neutral-900">3.3 Keahlian — Pengelompokan ATS</h4>
            <div className="mt-2.5 overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <tbody className="divide-y divide-neutral-100">
                  {sa.skillGroups.map((grp, i) => (
                    <tr key={i} className="align-top">
                      <td className="w-44 py-2 pr-3 font-semibold text-neutral-900">{grp.category}</td>
                      <td className="py-2 text-neutral-700">{grp.skills.join(', ')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {sa && (sa.educationNotes.length > 0 || sa.certificationNotes || sa.proportionNote) && (
          <div className="rounded-xl border border-neutral-200 p-4 text-sm space-y-2">
            <h4 className="font-bold text-neutral-900">3.4 Pendidikan, Sertifikasi, &amp; Proporsi CV</h4>
            {sa.proportionNote && <p className="text-amber-900">{sa.proportionNote}</p>}
            {sa.educationNotes.length > 0 && (
              <ul className="list-disc space-y-1 pl-5 text-neutral-700">
                {sa.educationNotes.map((n, i) => <li key={i}>{n}</li>)}
              </ul>
            )}
            {sa.certificationNotes && sa.certificationNotes.issues.length > 0 && (
              <div className="space-y-1">
                <ul className="list-disc space-y-1 pl-5 text-neutral-700">
                  {sa.certificationNotes.issues.map((n, i) => <li key={i}>{n}</li>)}
                </ul>
                {sa.certificationNotes.exampleAfter && (
                  <p className="rounded-md bg-neutral-50 px-3 py-1.5 text-xs text-neutral-800">
                    Contoh format: <code>{sa.certificationNotes.exampleAfter}</code>
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {result.timelineAudit.length > 0 && (
          <div className="rounded-xl border border-neutral-200 p-4 text-sm">
            <h4 className="font-bold text-neutral-900">3.5 Cek Linimasa</h4>
            {timelineAnomalies.length === 0 ? (
              <p className="mt-1.5 text-xs font-medium text-emerald-700">✓ Kronologi waktu rapi dan konsisten tanpa jeda kosong.</p>
            ) : (
              <div className="mt-2 overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-neutral-200 font-bold uppercase text-neutral-500">
                      <th className="py-2 pr-3">Periode</th>
                      <th className="py-2 pr-3">Kegiatan</th>
                      <th className="py-2">Catatan HR</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {timelineAnomalies.map((row, i) => (
                      <tr key={i} className="align-top">
                        <td className="whitespace-nowrap py-2 pr-3 font-semibold text-neutral-900">{row.period}</td>
                        <td className="py-2 pr-3 text-neutral-800">{row.activity}</td>
                        <td className="py-2 text-neutral-700">{row.hrNote}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </section>

      {/* 4. Bedah Pengalaman Kunci (ARC) */}
      {result.focusedArcEntries.length > 0 && (
        <section id="arc-terfokus" className={`scroll-mt-28 ${card} space-y-5`}>
          <div>
            <div className="flex items-center gap-2">
              <WandSparklesIcon className="h-4 w-4 text-brand-600" />
              <h3 className={heading}>4. Bedah Pengalaman Kunci ({result.focusedArcEntries.length} Pengalaman Relevan)</h3>
            </div>
            <p className="mt-1 text-xs text-neutral-600">
              <strong>Aksi (A)</strong> = apa yang kamu kerjakan · <strong>Hasil (R)</strong> = tangga <em>Tujuan → Output → Outcome → Dampak</em> · <strong>Konteks (C)</strong> = cakupan, alat, atau standar.
            </p>
          </div>

          {result.focusedArcEntries.map((entry, idx) => {
            const strongStatements = entry.statements.filter(
              (st) => st.actionLabel === 'jelas' && (st.resultLevel === 'outcome' || st.resultLevel === 'dampak'),
            )
            const weakStatements = entry.statements.filter(
              (st) => !(st.actionLabel === 'jelas' && (st.resultLevel === 'outcome' || st.resultLevel === 'dampak')),
            )
            return (
              <div key={entry.entryId} className="rounded-xl border border-neutral-200 p-4 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-bold text-neutral-900">
                    4.{idx + 1} {entry.title}{entry.period ? ` (${entry.period})` : ''}
                  </h4>
                  <span className="rounded-full border border-neutral-200 bg-neutral-50 px-2.5 py-0.5 text-xs font-semibold text-neutral-700">
                    {entry.isOrganization ? 'Organisasi Paling Relevan' : 'Pengalaman Inti'}
                  </span>
                </div>

                {/* Langkah 1 — Penilaian HR */}
                <div className="rounded-lg border border-brand-200/70 bg-brand-50/40 p-3 text-sm">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-brand-800">1. Penilaian HR</p>
                  <p className="mt-1 text-neutral-800">{entry.conclusion}</p>
                  {entry.reframeNote && (
                    <p className="mt-1.5 text-xs font-medium text-brand-800">{entry.reframeNote}</p>
                  )}
                </div>

                {/* Langkah 2 — Sorotan Kalimat & Data Opsional */}
                {(strongStatements.length > 0 || weakStatements.length > 0 || (entry.optionalQuestions?.length ?? 0) > 0) && (
                  <div className="rounded-lg border border-neutral-200 bg-neutral-50/60 p-3 space-y-2.5">
                    <p className="text-[11px] font-bold uppercase tracking-wide text-neutral-600">
                      2. Yang Sudah Kuat vs Perlu Diperbaiki
                    </p>
                    {strongStatements.length > 0 && (
                      <ul className="space-y-1 text-xs text-emerald-800">
                        {strongStatements.map((st, sIdx) => (
                          <li key={sIdx}>✓ Sudah kuat ({RESULT_LEVEL_LABEL[st.resultLevel] ?? st.resultLevel}): {st.statement}</li>
                        ))}
                      </ul>
                    )}
                    {weakStatements.length > 0 && (
                      <ul className="space-y-2">
                        {weakStatements.map((st, sIdx) => {
                          const verbatim = st.isVerbatim ?? isVerbatimInSource(st.statement, entry.beforeText)
                          return (
                            <li key={sIdx} className="rounded-lg border border-neutral-200/80 bg-white p-2.5 text-xs space-y-1">
                              <p className="font-medium text-neutral-900">
                                {verbatim ? `"${st.statement}"` : st.statement}
                              </p>
                              <div className="flex flex-wrap gap-1.5 text-[11px] font-semibold">
                                <span className="rounded bg-neutral-100 px-2 py-0.5 text-neutral-700">
                                  Aksi: {ACTION_LABEL_ID[st.actionLabel] ?? st.actionLabel}
                                </span>
                                <span className="rounded bg-neutral-100 px-2 py-0.5 text-neutral-700">
                                  Hasil: {RESULT_LEVEL_LABEL[st.resultLevel] ?? st.resultLevel}
                                </span>
                                <span className="rounded bg-neutral-100 px-2 py-0.5 text-neutral-700">
                                  Konteks: {CONTEXT_LABEL_ID[st.contextLabel] ?? st.contextLabel}
                                </span>
                              </div>
                              <p className="text-neutral-700">
                                <span className="font-semibold text-amber-900">Yang perlu dilengkapi:</span> {st.missingInfo}
                              </p>
                            </li>
                          )
                        })}
                      </ul>
                    )}
                    {(entry.optionalQuestions?.length ?? 0) > 0 && (
                      <div className="rounded-lg border border-sky-200/80 bg-sky-50/40 p-2.5 text-xs text-sky-950">
                        <p className="font-bold">Data opsional jika kamu miliki (jangan mengarang angka):</p>
                        <ul className="mt-1 list-disc space-y-0.5 pl-4">
                          {entry.optionalQuestions!.map((q, qIdx) => <li key={qIdx}>{q}</li>)}
                        </ul>
                      </div>
                    )}
                  </div>
                )}

                {/* Langkah 3 — Kalimat Perbaikan Siap Pakai */}
                <div className="space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-emerald-800">3. Kalimat Perbaikan Siap Pakai</p>
                  {entry.beforeText.trim() && (
                    <details className="rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs text-neutral-600">
                      <summary className="cursor-pointer font-semibold text-neutral-700">Kalimatmu saat ini (buka untuk membandingkan)</summary>
                      <p className="mt-1.5 whitespace-pre-line leading-relaxed">{entry.beforeText}</p>
                    </details>
                  )}
                  <FocusedRewriteTabs cleanBullets={entry.cleanBullets} guidedBullets={entry.guidedBullets} />
                </div>
              </div>
            )
          })}

          {(() => {
            const focusedSet = new Set(result.focusedArcEntries.map((f) => f.entryId))
            const others = result.entries.filter((e) => !focusedSet.has(e.entryId))
            if (others.length === 0) return null
            return (
              <div className="rounded-xl border border-neutral-200 bg-neutral-50/50 p-4 text-xs">
                <h4 className="font-bold uppercase tracking-wide text-neutral-700">Pengalaman Lainnya (Ringkasan)</h4>
                <ul className="mt-2 divide-y divide-neutral-200/70">
                  {others.map((other) => (
                    <li key={other.entryId} className="flex flex-wrap items-center justify-between gap-2 py-1.5">
                      <span className="font-medium text-neutral-900">
                        {entryDisplayLabel(other)}{other.dateRange ? ` · ${other.dateRange}` : ''}
                      </span>
                      <span className="text-neutral-600">
                        {ENTRY_TYPE_LABEL[other.entryType]} · {CLARITY[other.evidenceClarity].label}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )
          })()}

          {result.goalAsResultExamples.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-4 text-sm">
              <h4 className="font-bold text-amber-950">Kalimat Tujuan yang Menyamar sebagai Hasil</h4>
              <p className="mt-1 text-xs text-neutral-700">
                <strong>Cara menguji sendiri:</strong> Tanyakan <em>&ldquo;Kalau atasanku membaca kalimat ini, bisakah ia membuktikannya benar?&rdquo;</em> Jika belum, kalimat tersebut masih niat/tujuan, bukan hasil.
              </p>
              <ul className="mt-2.5 space-y-2 text-xs">
                {result.goalAsResultExamples.map((g, i) => (
                  <li key={i} className="rounded-lg bg-white/80 p-2.5">
                    <p className="font-semibold text-neutral-900">{g.locationLabel}: &ldquo;{g.phrase}&rdquo;</p>
                    <p className="mt-0.5 text-brand-800">Saran: {g.suggestion}</p>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {/* 5. Simulasi Pertanyaan Interview */}
      {result.interviewPrep.length > 0 && (
        <section id="interview" className={`scroll-mt-28 ${card}`}>
          <h3 className={heading}>5. Simulasi Interview Fokus ({result.interviewPrep.length} Pertanyaan · Pola STAR)</h3>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-neutral-200 text-xs font-bold uppercase text-neutral-500">
                  <th className="py-2 pr-3">Pertanyaan</th>
                  <th className="py-2 pr-3">Tujuan Interviewer</th>
                  <th className="py-2">Isi Jawaban yang Diharapkan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {result.interviewPrep.map((item, i) => (
                  <tr key={i} className="align-top">
                    <td className="py-2.5 pr-3 font-semibold text-neutral-900">{item.question}</td>
                    <td className="py-2.5 pr-3 text-neutral-700">{item.interviewerGoal}</td>
                    <td className="py-2.5 text-neutral-800">{item.expectedAnswerContains}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* 6. Rencana Aksi & Todolist Kesiapan CV Terpadu */}
      <div id="checklist" className="scroll-mt-28 space-y-6">
        {result.priorityTable.length === 0 && result.structuredChecklist && (
          <section className={card}>
            <h3 className={heading}>6. Rencana Aksi Sebelum Melamar</h3>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              {result.structuredChecklist.highPriority.length > 0 && (
                <div>
                  <p className="text-xs font-bold uppercase text-rose-800">Prioritas Tinggi</p>
                  <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs text-neutral-800">
                    {result.structuredChecklist.highPriority.map((c, i) => <li key={i}>{c}</li>)}
                  </ul>
                </div>
              )}
              {result.structuredChecklist.mediumPriority.length > 0 && (
                <div>
                  <p className="text-xs font-bold uppercase text-amber-800">Prioritas Sedang</p>
                  <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs text-neutral-800">
                    {result.structuredChecklist.mediumPriority.map((c, i) => <li key={i}>{c}</li>)}
                  </ul>
                </div>
              )}
            </div>
          </section>
        )}
        <ReadinessTodoSectionV5 analysisId={analysisId} items={checklist} interactiveTodos={interactiveTodos} />
      </div>
    </div>
  )
}

export function AnalysisReportV52({
  result,
  analysisId,
  interactiveTodos = true,
}: {
  result: GlobalCvAnalysisV52
  analysisId: string
  interactiveTodos?: boolean
}) {
  if (result.screeningDecision) {
    return <SeniorHrArcReportView result={result} analysisId={analysisId} interactiveTodos={interactiveTodos} />
  }
  const entryById = new Map(result.entries.map((entry) => [entry.entryId, entry]))
  const draftByEntryId = new Map(result.safeDrafts.map((draft) => [draft.entryId, draft]))
  const critiqueByEntryId = new Map((result.entryCritiques ?? []).map((critique) => [critique.entryId, critique]))
  const checklist = buildV52ChecklistItems(result)
  const minorFixes = result.minorFixes ?? []
  const substantiveGaps = result.substantiveGaps ?? []
  const primary = result.entries.filter((entry) => entry.isPrimary)
  const supporting = result.entries.filter((entry) => !entry.isPrimary)
  const profileActionHandlesDraft = Boolean(
    result.profileDraft &&
    result.priorities.some((a) => a.findingCodes.some((c) => c === 'profile_too_long' || c === 'profile_repeats_experience' || c === 'generic_profile')),
  )

  return (
    <div className="space-y-6">
      {/* 1. Kacamata Perekrut & Kondisi CV */}
      <section id="kondisi-cv" className={`scroll-mt-28 ${card}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <SparklesIcon className="h-4 w-4 text-brand-600" />
            <p className="text-xs font-bold uppercase tracking-wide text-neutral-500">
              Kacamata Perekrut · {result.candidateContext.targetRole}
            </p>
          </div>
          <span className={`rounded-full border px-3 py-1 text-xs font-bold ${STATUS_TONE[result.cvStatus]}`}>
            {CV_STATUS_LABEL[result.cvStatus]}
          </span>
        </div>
        <h2 className="mt-2 text-lg font-bold text-neutral-900">{CV_STATUS_LABEL[result.cvStatus]}</h2>
        {result.recruiterDiagnosis ? (
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-3.5">
              <p className="text-[11px] font-bold uppercase tracking-wide text-emerald-800">Daya Tarik Utamamu</p>
              <p className="mt-1 text-sm leading-relaxed text-neutral-800">{result.recruiterDiagnosis.strengthSummary}</p>
            </div>
            <div className="rounded-xl border border-amber-200/80 bg-amber-50/40 p-3.5">
              <p className="text-[11px] font-bold uppercase tracking-wide text-amber-900">Kelemahan Paling Kritis</p>
              <p className="mt-1 text-sm leading-relaxed text-neutral-800">{result.recruiterDiagnosis.criticalWeakness}</p>
            </div>
            <div className="rounded-xl border border-sky-200/80 bg-sky-50/40 p-3.5">
              <p className="text-[11px] font-bold uppercase tracking-wide text-sky-900">Dampak Jika Diperbaiki</p>
              <p className="mt-1 text-sm leading-relaxed text-neutral-800">{result.recruiterDiagnosis.upgradeImpact}</p>
            </div>
          </div>
        ) : result.recruiterVerdict ? (
          <div className="mt-3 rounded-xl border border-brand-200/70 bg-brand-50/40 p-4">
            <p className="text-xs font-bold uppercase tracking-wide text-brand-800">Kesan 10 Detik Pertama</p>
            <p className="mt-1.5 text-sm leading-relaxed text-neutral-800">{result.recruiterVerdict}</p>
          </div>
        ) : null}
        <p className="mt-3 text-sm text-neutral-700">{formatEvidenceSummary(result.evidenceSummary)}</p>
        {result.candidateContext.levelNote && (
          <p className="mt-1.5 text-sm text-neutral-600">{result.candidateContext.levelNote}</p>
        )}
        {result.documentHealth.warnings.length > 0 && (
          <ul className="mt-3 space-y-1 text-xs text-amber-800">
            {result.documentHealth.warnings.map((warning, i) => (
              <li key={i} className="flex items-start gap-2">
                <AlertTriangleIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{warning}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* 2. Yang Sudah Kuat */}
      <section className={card}>
        <h3 className={heading}>Yang sudah kuat</h3>
        {result.strengths.length > 0 ? (
          <ul className="mt-3 space-y-1.5 text-sm text-emerald-900">
            {result.strengths.map((strength, i) => (
              <li key={i} className="flex items-start gap-2">
                <CheckCircle2Icon className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>{strength.text}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-neutral-600">
            Kekuatan akan lebih terlihat setelah kontribusi diperjelas.
          </p>
        )}
      </section>

      {/* 3. Yang Perlu Diperbaiki */}
      <section className="space-y-3">
        <h3 className={heading}>Yang perlu diperbaiki</h3>
        {result.priorities.length === 0 ? (
          <p className={`${card} text-sm text-emerald-800`}>
            Tidak ada perbaikan besar. CV-mu sudah bisa dipakai.
          </p>
        ) : (
          result.priorities.map((action, idx) => {
            const isProfileAction = action.findingCodes.some(
              (c) => c === 'profile_too_long' || c === 'profile_repeats_experience' || c === 'generic_profile',
            )
            const linkedDraftIds = action.entryIds.filter((id) => draftByEntryId.has(id))
            return (
              <article key={action.id} id={v52ActionAnchor(action.id)} className={`scroll-mt-28 ${card} border-brand-200`}>
                <p className="text-xs font-bold uppercase tracking-wide text-brand-700">
                  Prioritas {idx + 1} · {ACTION_TYPE_LABEL[action.type]}
                </p>
                <h4 className="mt-1 text-base font-bold text-neutral-900">{actionDisplayTitle(action.title)}</h4>
                <dl className="mt-3 space-y-2 text-sm">
                  <div>
                    <dt className="text-xs font-semibold text-neutral-500">Apa yang ditemukan</dt>
                    <dd className="text-neutral-800">{action.finding}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold text-neutral-500">Langkah aksi</dt>
                    <dd className="text-neutral-800">{action.instruction}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold text-neutral-500">Mengapa penting</dt>
                    <dd className="text-neutral-700">{action.contextNote || action.reason}</dd>
                  </div>
                </dl>
                {isProfileAction && result.profileDraft && (
                  <ProfileDraftBox profileDraft={result.profileDraft} />
                )}
                {action.examplePattern && !(isProfileAction && result.profileDraft) && (
                  <div className="mt-3 rounded-xl border border-sky-200 bg-sky-50/50 p-3.5">
                    <p className="text-xs font-bold uppercase tracking-wide text-sky-900">
                      Contoh Pola Penulisan Berbasis ARC
                    </p>
                    <p className="mt-1 text-sm leading-relaxed text-neutral-800">{action.examplePattern}</p>
                  </div>
                )}
                {action.optionalQuestions.length > 0 && (
                  <div className="mt-3 rounded-xl border border-neutral-200 bg-neutral-50 p-3">
                    <p className="text-xs font-semibold text-neutral-600">Pertanyaan bantu (opsional)</p>
                    <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-neutral-700">
                      {action.optionalQuestions.map((q) => <li key={`${q.entryId}-${q.id}`}>{q.text}</li>)}
                    </ul>
                  </div>
                )}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  {action.entryIds.length > 0 ? (
                    <p className="text-xs text-neutral-500">
                      Bagian terkait:{' '}
                      {action.entryIds.map((id, i) => {
                        const entry = entryById.get(id)
                        if (!entry) return null
                        return (
                          <span key={id}>
                            {i > 0 ? ', ' : ''}
                            <a href={`#${v52EntryAnchor(id)}`} className="font-semibold text-brand-700 hover:underline">
                              {entryDisplayLabel(entry)}
                            </a>
                          </span>
                        )
                      })}
                    </p>
                  ) : <span />}
                  {linkedDraftIds.length > 0 && (
                    <a
                      href={`#${v52DraftAnchor(linkedDraftIds[0]!)}`}
                      className="inline-flex items-center rounded-lg border border-brand-200 bg-brand-50 px-3 py-1.5 text-xs font-bold text-brand-800 hover:bg-brand-100"
                    >
                      Lihat &amp; Salin Contoh Penulisan ↓
                    </a>
                  )}
                </div>
              </article>
            )
          })
        )}
      </section>

      {/* 3b. Celah Substantif */}
      {substantiveGaps.length > 0 && (
        <section id="celah-substantif" className={`scroll-mt-28 ${card}`}>
          <h3 className={heading}>Celah substantif yang perlu diwaspadai</h3>
          <p className="mt-1 text-xs text-neutral-500">
            Catatan kedalaman isi di luar sekadar format agar daya saing CV-mu lebih kuat.
          </p>
          <div className="mt-3 space-y-3">
            {substantiveGaps.map((gap, i) => (
              <div key={i} className="rounded-xl border border-amber-200/70 bg-amber-50/30 p-3.5 text-sm">
                <p className="font-bold text-neutral-900">{gap.title}</p>
                <p className="mt-1 text-neutral-700"><span className="font-semibold text-amber-900">Kenapa berisiko:</span> {gap.whyItMatters}</p>
                <p className="mt-1 text-neutral-800"><span className="font-semibold text-brand-800">Langkah perbaikan:</span> {gap.action}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 3c. Perbaikan kecil */}
      {minorFixes.length > 0 && (
        <section id="perbaikan-kecil" className={`scroll-mt-28 ${card}`}>
          <h3 className={heading}>Perbaikan kecil</h3>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-neutral-700">
            {minorFixes.map((fix) => <li key={fix.code}>{fix.text}</li>)}
          </ul>
        </section>
      )}

      {/* 4. Kecocokan Posisi */}
      {result.roleFit && (
        <section className={card}>
          <div className="flex items-center gap-2">
            <CompassIcon className="h-4 w-4 text-brand-600" />
            <h3 className={heading}>Kecocokan posisi</h3>
          </div>
          <p className="mt-1 text-xs text-neutral-500">
            {result.roleFit.source === 'job_description'
              ? 'Kesesuaian terhadap lowongan yang kamu masukkan.'
              : `Perkiraan umum untuk posisi ${result.roleFit.targetRole}. Masukkan deskripsi lowongan untuk hasil yang lebih tepat.`}
          </p>
          {result.roleFit.tooBroad ? (
            <p className="mt-3 text-sm text-neutral-700">
              Target posisi masih terlalu luas untuk dicocokkan. Coba tulis posisi yang lebih spesifik atau tempel deskripsi lowongan.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-neutral-100">
              {result.roleFit.requirements.map((req) => {
                const match = MATCH[req.match] ?? MATCH.cannot_assess!
                const evidence = requirementEvidence(req, entryById)
                return (
                  <li key={req.id} className="py-2.5 text-sm">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="text-neutral-800">{requirementText(req.text)}</span>
                      <span className={`text-xs font-bold ${match.tone}`}>{match.label}</span>
                    </div>
                    {evidence.length > 0 && (
                      <p className="mt-0.5 text-xs text-neutral-500">Bukti: {evidence.join(', ')}</p>
                    )}
                    {req.tip && (
                      <p className="mt-1 text-xs text-sky-800">Saran: {req.tip}</p>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      )}

      {/* 5. Contoh Penulisan Ulang Berpola ARC */}
      {(result.draftsStatus !== 'not_needed' || (!profileActionHandlesDraft && result.profileDraft)) && (
        <section id="contoh-penulisan" className={`scroll-mt-28 ${card}`}>
          <div className="flex items-center gap-2">
            <WandSparklesIcon className="h-4 w-4 text-brand-600" />
            <h3 className={heading}>Contoh Penulisan Ulang Berpola ARC (Siap Pakai)</h3>
          </div>
          <p className="mt-1 text-xs text-neutral-500">
            Disusun murni dari fakta di CV-mu dengan pola Aksi – Hasil – Konteks (ARC) tanpa menambah klaim baru.
          </p>
          {!profileActionHandlesDraft && result.profileDraft && (
            <ProfileDraftBox profileDraft={result.profileDraft} />
          )}
          {result.draftsStatus !== 'not_needed' && (result.safeDrafts.length === 0 ? (
            <p className="mt-3 text-sm text-neutral-600">
              Draf belum tersedia untuk analisis ini. Ikuti langkah di bagian Yang Perlu Diperbaiki untuk menulis ulang sendiri.
            </p>
          ) : (
            <div className="mt-4 space-y-4">
              {result.safeDrafts.map((draft) => {
                const entry = entryById.get(draft.entryId)
                const chips = entry ? arcStatusChips(entry) : []
                return (
                  <div key={draft.draftId} id={v52DraftAnchor(draft.entryId)} className="scroll-mt-28 rounded-xl border border-neutral-200 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-bold text-neutral-900">{entry ? entryTitle(entry) : draft.entryId}</p>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${
                          draft.status === 'ready'
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                            : 'border-amber-200 bg-amber-50 text-amber-800'
                        }`}
                      >
                        {draft.status === 'ready' ? 'Siap salin' : 'Periksa dulu'}
                      </span>
                    </div>
                    {chips.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {chips.map((chip) => (
                          <span
                            key={chip.key}
                            className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                              chip.ok ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
                            }`}
                          >
                            {chip.ok ? '✓' : '○'} {chip.label}
                          </span>
                        ))}
                      </div>
                    )}
                    {draft.beforeText?.trim() && (
                      <details className="mt-3 rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs text-neutral-600">
                        <summary className="cursor-pointer font-semibold text-neutral-700">Teks asli di CV-mu (Sebelum)</summary>
                        <p className="mt-1.5 whitespace-pre-line leading-relaxed">{draft.beforeText}</p>
                      </details>
                    )}
                    <div className="mt-3 rounded-lg border border-emerald-200/70 bg-emerald-50/30 p-3">
                      <p className="text-[11px] font-bold uppercase tracking-wide text-emerald-800">
                        Contoh Penulisan Baru (Sesudah)
                      </p>
                      <ul className="mt-1.5 list-disc space-y-1.5 pl-5 text-sm text-neutral-800">
                        {draft.bullets.map((bullet, i) => <li key={i}>{bullet}</li>)}
                      </ul>
                      {draft.improvementNote && (
                        <p className="mt-2.5 rounded-md bg-white/80 px-2.5 py-1.5 text-xs leading-relaxed text-emerald-900">
                          <strong>Kenapa versi ini lebih kuat:</strong> {draft.improvementNote}
                        </p>
                      )}
                    </div>
                    {draft.highlights.length > 0 && (
                      <ul className="mt-3 space-y-1 rounded-lg bg-amber-50 p-3 text-xs text-amber-900">
                        {draft.highlights.map((h, i) => (
                          <li key={i}>
                            <strong>{HIGHLIGHT_LABEL[h.reason]}:</strong> &ldquo;{h.text}&rdquo;. {h.note}
                          </li>
                        ))}
                      </ul>
                    )}
                    <div className="mt-3">
                      <CopyRevisionButton text={draft.bullets.map((b) => `• ${b}`).join('\n')} />
                    </div>
                  </div>
                )
              })}
            </div>
          ))}
        </section>
      )}

      {/* 6. Rincian seluruh bagian CV */}
      {result.entries.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <ListChecksIcon className="h-4 w-4 text-brand-600" />
            <h3 className={heading}>Rincian pengalaman ({result.entries.length})</h3>
          </div>
          {[...primary, ...supporting].map((entry) => (
            <EntryDetails key={entry.entryId} entry={entry} critique={critiqueByEntryId.get(entry.entryId) ?? null} />
          ))}
        </section>
      )}

      {/* 7. Todolist Kesiapan CV */}
      <ReadinessTodoSectionV5 analysisId={analysisId} items={checklist} interactiveTodos={interactiveTodos} />
    </div>
  )
}

function EntryDetails({ entry, critique }: { entry: V52EntryAssessment; critique: V52EntryCritique | null }) {
  const clarity = CLARITY[entry.evidenceClarity]
  const chips = arcStatusChips(entry)
  const { arc } = entry
  return (
    <details id={v52EntryAnchor(entry.entryId)} className="scroll-mt-28 rounded-2xl border border-neutral-200 bg-white p-5">
      <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-sm font-bold text-neutral-900">
          <FileTextIcon className="h-4 w-4 text-neutral-400" />
          {entryTitle(entry)}
        </span>
        <span className="flex items-center gap-2 text-xs">
          <span className="text-neutral-500">
            {ENTRY_TYPE_LABEL[entry.entryType]}
            {entry.dateRange ? ` · ${entry.dateRange}` : ''}
          </span>
          <span className={`rounded-full border px-2 py-0.5 font-bold ${clarity.tone}`}>{clarity.label}</span>
        </span>
      </summary>
      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {chips.map((chip) => (
          <span
            key={chip.key}
            className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
              chip.ok ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
            }`}
          >
            {chip.ok ? '✓' : '○'} {chip.label}
          </span>
        ))}
      </div>
      <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-3">
        <div>
          <dt className="text-xs font-semibold text-neutral-500">Apa yang kamu lakukan</dt>
          <dd className="mt-0.5 text-neutral-800">
            {arc.action.labels.length > 0 ? arc.action.labels.join('; ') : 'Belum terlihat jelas'}
            {arc.action.methods.length > 0 && (
              <span className="block text-xs text-neutral-500">Cara: {arc.action.methods.join(', ')}</span>
            )}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-semibold text-neutral-500">Hasilnya</dt>
          <dd className="mt-0.5 text-neutral-800">
            {arc.results.length > 0
              ? arc.results.map((r, i) => {
                  const sameTypeAll = arc.results.every((x) => x.type === arc.results[0]?.type)
                  return (
                    <span key={i} className="block">
                      {(!sameTypeAll || i === 0) && (
                        <span className="text-xs text-neutral-500">{RESULT_TYPE_LABEL[r.type] ?? r.type}: </span>
                      )}
                      {r.label}
                    </span>
                  )
                })
              : 'Belum terlihat'}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-semibold text-neutral-500">Konteks</dt>
          <dd className="mt-0.5 text-neutral-800">
            {(() => {
              const seen = new Set<string>()
              const unique = [...arc.context.labels, ...arc.context.scopeEvidence].filter((item) => {
                const k = item.trim().toLowerCase()
                if (!k || seen.has(k)) return false
                seen.add(k)
                return true
              })
              return unique.join('; ') || 'Belum terlihat'
            })()}
          </dd>
        </div>
      </dl>
      {critique && (
        <div className="mt-3 grid gap-2.5 rounded-xl border border-neutral-200 bg-neutral-50/80 p-3 text-xs sm:grid-cols-3">
          <div>
            <p className="font-bold text-emerald-800">Yang sudah kuat</p>
            <p className="mt-0.5 leading-relaxed text-neutral-700">{critique.whatWorks}</p>
          </div>
          <div>
            <p className="font-bold text-amber-900">Kelemahan / celah</p>
            <p className="mt-0.5 leading-relaxed text-neutral-700">{critique.weakness}</p>
          </div>
          <div>
            <p className="font-bold text-brand-800">Cara naik kelas</p>
            <p className="mt-0.5 leading-relaxed text-neutral-800">{critique.howToElevate}</p>
          </div>
        </div>
      )}
    </details>
  )
}
