import PDFDocument from 'pdfkit'

import { CV_STATUS_LABEL, formatEvidenceSummary } from '../lib/v5-2/assessment'
import { buildV52ChecklistItems, requirementEvidence, requirementText } from '../lib/v5-2/checklist'
import { isVerbatimInSource } from '../lib/v5-2/deterministic-audits'
import { ACTION_TYPE_LABEL, actionDisplayTitle, cleanHrConclusion, stripStrengthEvidencePrefix } from '../lib/v5-2/planner'
import type { GlobalCvAnalysisV52 } from '../schemas/analysis-v5-2.schema'

/**
 * PDF ringkas V5.2 (master Bagian 27): kondisi CV dan kekuatan, 0–3 tindakan,
 * kecocokan posisi, maksimal 3 draf aman, dan Todolist Kesiapan CV.
 */

const MATCH_LABEL: Record<string, string> = {
  proven: 'Terbukti langsung',
  related: 'Terbukti sebagian',
  not_shown: 'Belum ditemukan',
  cannot_assess: 'Perlu diverifikasi',
}

const ASPECT_STATUS_LABEL: Record<string, string> = {
  kuat: 'Kuat',
  cukup: 'Cukup',
  perlu_diperbaiki: 'Perlu diperbaiki',
  perlu_diverifikasi: 'Perlu diverifikasi',
  belum_ada: 'Belum ada',
}

const PRIORITY_LABEL: Record<string, string> = {
  high: 'TINGGI',
  medium: 'SEDANG',
  low: 'RENDAH',
}

const RESULT_LEVEL_LABEL: Record<string, string> = {
  tidak_ada: 'Tidak ada',
  tujuan: 'Tujuan',
  output: 'Output',
  outcome: 'Outcome',
  dampak: 'Dampak',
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

export async function generateV52CompactPdf(options: {
  result: GlobalCvAnalysisV52
  candidateName: string | null
  targetRole: string
}): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 48, bufferPages: true })
    const chunks: Buffer[] = []
    doc.on('data', (chunk: Buffer) => chunks.push(chunk))
    doc.on('end', () => resolve(Buffer.concat(chunks)))
    doc.on('error', reject)

    const { result } = options
    const entryById = new Map(result.entries.map((entry) => [entry.entryId, entry]))
    const clip = (text: string, max = 260) => {
      const clean = text.replace(/\s+/g, ' ').trim()
      return clean.length <= max ? clean : `${clean.slice(0, max - 1).trimEnd()}…`
    }
    const ensureSpace = (minHeight = 120) => {
      if (doc.y > doc.page.height - minHeight) doc.addPage()
    }
    const safePdfText = (s: string) => s
      .replace(/[✓✔]/g, '[v]')
      .replace(/[✗✘]/g, '[x]')
      .replace(/→/g, '->')
      .replace(/←/g, '<-')
    const section = (title: string) => {
      ensureSpace(135)
      doc.moveDown(0.75)
      doc.fillColor('#0F172A').fontSize(12).text(safePdfText(title))
      const y = doc.y + 2
      doc.moveTo(48, y).lineTo(547, y).lineWidth(0.5).strokeColor('#CBD5E1').stroke()
      doc.moveDown(0.45)
    }
    const body = (text: string, color = '#334155', size = 9.5) => {
      doc.fontSize(size).fillColor(color).text(safePdfText(text), { lineGap: 2.5 })
    }

    doc.fontSize(16).fillColor('#0F172A').text('Laporan Analisis & Panduan Perbaikan CV')
    doc.moveDown(0.25)
    body(`${options.candidateName || 'Kandidat'} · ${options.targetRole} · ${new Date().toISOString().slice(0, 10)}`, '#475569', 10)

    if (result.screeningDecision) {
      const d = result.screeningDecision
      section(`1. Ringkasan Eksekutif: ${d.headline}`)
      body(d.summary, '#1E293B', 10)
      doc.moveDown(0.2)
      body(`Kesimpulan HR: ${cleanHrConclusion(d.conclusion)}`, '#0369A1', 9.5)
      if (result.strengthGroups.length > 0) {
        doc.moveDown(0.2)
        body('Modal Terkuat:', '#047857', 9.5)
        for (const g of result.strengthGroups.slice(0, 3)) {
          const detail = stripStrengthEvidencePrefix(g.bullets[0] || g.summary)
          body(`• ${g.title} — ${detail}`, '#1E293B', 9)
        }
      }
      if (d.blockingFactors.length > 0) {
        doc.moveDown(0.2)
        body('Penahan Utama:', '#92400E', 9.5)
        d.blockingFactors.forEach((f, idx) => body(`${idx + 1}. ${f}`, '#92400E', 9))
      }
      if (d.isConditionalWithoutJd) {
        body('Catatan: Dinilai berdasarkan kebutuhan umum posisi (tanpa lowongan spesifik).', '#64748B', 8.5)
      }
      for (const w of result.documentHealth.warnings) body(`! ${w}`, '#92400E', 9)

      if (result.aspectSummary.length > 0) {
        doc.moveDown(0.25)
        body(`Peta ${result.aspectSummary.length} Indikator:`, '#0F172A', 9.5)
        for (const row of result.aspectSummary) {
          ensureSpace(45)
          body(`• ${row.aspect} [${ASPECT_STATUS_LABEL[row.status] ?? row.status}] — ${row.note}`, '#334155', 8.5)
        }
      }

      if (result.roleFit && !result.roleFit.tooBroad && result.roleFit.requirements.length > 0) {
        const reqs = result.roleFit.requirements
        const provenCnt = reqs.filter((r) => r.match === 'proven').length
        const relatedCnt = reqs.filter((r) => r.match === 'related').length
        const notShownCnt = reqs.filter((r) => r.match === 'not_shown').length
        section(`2. Kecocokan Posisi ${result.roleFit.targetRole} (${provenCnt} Terbukti · ${relatedCnt} Terkait · ${notShownCnt} Belum Ada)`)
        for (const req of reqs) {
          ensureSpace(80)
          body(`• ${requirementText(req.text)}: ${MATCH_LABEL[req.match] ?? req.match}`, '#0F172A', 9.5)
          if (req.evidenceNote?.trim()) {
            body(`   Bukti: ${req.evidenceNote.trim()}`, '#475569', 8.5)
          } else {
            const ev = requirementEvidence(req, entryById)
            if (ev.length > 0) body(`   Bukti: ${ev.join(' · ')}`, '#64748B', 8.5)
          }
          if (req.tip) body(`   Tindakan: ${req.tip}`, '#0369A1', 8.5)
        }
      }

      const sa = result.sectionAudits
      const timelineAnomalies = result.timelineAudit.filter((t) => t.kind !== 'normal')
      if (sa || result.timelineAudit.length > 0) {
        section('3. Audit Bagian CV & Linimasa')
        let subIdx = 1
        if (sa?.header && (sa.header.issues.length > 0 || sa.header.fixes.length > 0)) {
          body(`3.${subIdx++} Header & Kontak [${PRIORITY_LABEL[sa.header.priority]}]`, '#0F172A', 10)
          for (const i of sa.header.issues) body(`• ${i}`, '#334155', 9)
          for (const f of sa.header.fixes) body(`• Saran: ${f}`, '#0369A1', 9)
          if (sa.header.exampleBlock) body(`Contoh: ${sa.header.exampleBlock}`, '#475569', 8.5)
        }
        if (sa?.profile) {
          body(`3.${subIdx++} Ringkasan Profil [${PRIORITY_LABEL[sa.profile.priority]}]`, '#0F172A', 10)
          for (const c of sa.profile.unverifiedClaims) {
            body(`• Klaim perlu diverifikasi: "${c.quote}" — ${c.issue}`, '#92400E', 9)
            body(`   Jika YA: ${c.ifTrueAction} | Jika TIDAK: ${c.ifFalseAction}`, '#475569', 8.5)
          }
          if (result.profileDraft) {
            body(`Versi siap salin: ${result.profileDraft.afterText}`, '#0F172A', 9.5)
          }
        }
        if (sa && sa.skillGroups.length > 0) {
          body(`3.${subIdx++} Keahlian ATS`, '#0F172A', 10)
          for (const grp of sa.skillGroups) {
            body(`• ${grp.category}: ${grp.skills.join(', ')}`, '#334155', 9)
          }
        }
        if (sa && (sa.proportionNote || sa.educationNotes.length > 0 || (sa.certificationNotes?.issues.length ?? 0) > 0 || sa.certificationNotes?.exampleAfter)) {
          body(`3.${subIdx++} Pendidikan, Sertifikasi, & Proporsi CV`, '#0F172A', 10)
          if (sa.proportionNote) body(`• Proporsi CV: ${sa.proportionNote}`, '#92400E', 9)
          for (const n of sa.educationNotes) body(`• Pendidikan: ${n}`, '#334155', 9)
          for (const n of sa.certificationNotes?.issues ?? []) body(`• Sertifikasi: ${n}`, '#334155', 9)
          if (sa.certificationNotes?.exampleAfter) body(`Contoh format sertifikasi: ${sa.certificationNotes.exampleAfter}`, '#475569', 8.5)
        }

        if (result.timelineAudit.length > 0) {
          doc.moveDown(0.25)
          body(`3.${subIdx++} Cek Linimasa`, '#0F172A', 10)
          if (timelineAnomalies.length === 0) {
            body('• Kronologi waktu rapi dan konsisten tanpa jeda kosong.', '#047857', 8.5)
          } else {
            for (const t of timelineAnomalies) {
              body(`• ${t.period} — ${t.activity}: ${t.hrNote}`, '#334155', 8.5)
            }
          }
        }
      }

      if (result.focusedArcEntries.length > 0) {
        section('4. Bedah Pengalaman Kunci (ARC)')
        result.focusedArcEntries.forEach((entry, idx) => {
          ensureSpace(120)
          body(`4.${idx + 1} ${entry.title}${entry.period ? ` (${entry.period})` : ''}`, '#0F172A', 10.5)
          body(`1. Penilaian HR: ${entry.conclusion}`, '#1E293B', 9)
          if (entry.reframeNote) body(entry.reframeNote, '#0369A1', 8.5)
          const strongSt = entry.statements.filter((st) => st.actionLabel === 'jelas' && (st.resultLevel === 'outcome' || st.resultLevel === 'dampak'))
          const weakSt = entry.statements.filter((st) => !(st.actionLabel === 'jelas' && (st.resultLevel === 'outcome' || st.resultLevel === 'dampak')))
          for (const st of strongSt) {
            body(`  [v] Sudah kuat (${RESULT_LEVEL_LABEL[st.resultLevel] ?? st.resultLevel}): ${clip(st.statement, 140)}`, '#047857', 8.5)
          }
          for (const st of weakSt) {
            ensureSpace(50)
            const verbatim = st.isVerbatim ?? isVerbatimInSource(st.statement, entry.beforeText)
            const stmtLabel = verbatim ? `"${clip(st.statement, 160)}"` : clip(st.statement, 160)
            const actionText = ACTION_LABEL_ID[st.actionLabel] ?? st.actionLabel
            const resultText = RESULT_LEVEL_LABEL[st.resultLevel] ?? st.resultLevel
            const contextText = CONTEXT_LABEL_ID[st.contextLabel] ?? st.contextLabel
            body(`  - ${stmtLabel} -> Aksi: ${actionText} | Hasil: ${resultText} | Konteks: ${contextText}`, '#334155', 8.5)
            body(`    Yang perlu dilengkapi: ${st.missingInfo}`, '#64748B', 8)
          }
          for (const q of entry.optionalQuestions ?? []) {
            body(`  ? Data opsional: ${q}`, '#0369A1', 8)
          }
          const bullets = entry.cleanBullets.length > 0 ? entry.cleanBullets : entry.guidedBullets
          if (bullets.length > 0) {
            body('3. Kalimat perbaikan siap pakai:', '#047857', 9)
            for (const b of bullets) doc.fontSize(9).fillColor('#0F172A').text(safePdfText(`• ${b}`), { indent: 10, lineGap: 2 })
          }
          doc.moveDown(0.35)
        })
      }

      if (result.interviewPrep.length > 0) {
        section('5. Simulasi Interview Fokus (Pola STAR)')
        for (const item of result.interviewPrep) {
          ensureSpace(70)
          body(`• Pertanyaan: ${item.question}`, '#0F172A', 9.5)
          body(`   Tujuan: ${item.interviewerGoal}`, '#64748B', 8.5)
          body(`   Isi jawaban: ${item.expectedAnswerContains}`, '#0369A1', 8.5)
        }
      }

      section('6. Rencana Aksi & Todolist Kesiapan CV')
      for (const item of buildV52ChecklistItems(result)) {
        ensureSpace(45)
        body(`${item.done ? '[v]' : '[ ]'} ${item.label}${item.helper && !item.done ? ` — ${item.helper}` : ''}`, '#334155', 9)
      }

      const range = doc.bufferedPageRange()
      for (let i = range.start; i < range.start + range.count; i += 1) {
        doc.switchToPage(i)
        const prevBottom = doc.page.margins.bottom
        doc.page.margins.bottom = 0
        doc.fontSize(8).fillColor('#94A3B8').text(
          `Langkah Karier · Halaman ${i + 1} dari ${range.count}`,
          48,
          doc.page.height - 30,
          { align: 'right', width: doc.page.width - 96, lineBreak: false },
        )
        doc.page.margins.bottom = prevBottom
      }
      doc.end()
      return
    }

    section('Kacamata Perekrut & Kondisi CV')
    body(CV_STATUS_LABEL[result.cvStatus], '#0F172A', 11)
    if (result.recruiterDiagnosis) {
      doc.moveDown(0.2)
      body(`• Daya Tarik Utama: ${result.recruiterDiagnosis.strengthSummary}`, '#1E293B', 9.5)
      body(`• Kelemahan Paling Kritis: ${result.recruiterDiagnosis.criticalWeakness}`, '#92400E', 9.5)
      body(`• Dampak Jika Diperbaiki: ${result.recruiterDiagnosis.upgradeImpact}`, '#0369A1', 9.5)
      doc.moveDown(0.2)
    } else if (result.recruiterVerdict) {
      doc.moveDown(0.2)
      body(result.recruiterVerdict, '#1E293B', 10)
      doc.moveDown(0.2)
    }
    body(formatEvidenceSummary(result.evidenceSummary), '#475569', 9.5)
    if (result.candidateContext.levelNote) body(result.candidateContext.levelNote, '#64748B', 9)
    for (const warning of result.documentHealth.warnings) body(`! ${warning}`, '#92400E', 9)

    section('Yang Sudah Kuat')
    if (result.strengths.length > 0) {
      for (const strength of result.strengths) body(`• ${strength.text}`, '#1E293B', 9.5)
    } else {
      body('Kekuatan akan lebih terlihat setelah kontribusi diperjelas.', '#64748B', 9.5)
    }

    section('Yang Perlu Diperbaiki')
    if (result.priorities.length === 0) {
      body('Tidak ada perbaikan besar. CV-mu sudah bisa dipakai.', '#1E293B', 9.5)
    }
    result.priorities.forEach((action, idx) => {
      body(`${idx + 1}. ${actionDisplayTitle(action.title)} (${ACTION_TYPE_LABEL[action.type]})`, '#0F172A', 10.5)
      body(`Ditemukan: ${action.finding}`, '#334155', 9.5)
      body(`Langkah aksi: ${action.instruction}`, '#334155', 9.5)
      body(`Mengapa: ${action.contextNote || action.reason}`, '#64748B', 9)
      if (action.examplePattern) body(`Contoh pola ARC: ${action.examplePattern}`, '#0369A1', 9)
      doc.moveDown(0.45)
    })

    if ((result.substantiveGaps ?? []).length > 0) {
      section('Celah Substantif yang Perlu Diwaspadai')
      for (const gap of result.substantiveGaps) {
        body(`• ${gap.title}`, '#0F172A', 9.5)
        body(`   Kenapa berisiko: ${gap.whyItMatters}`, '#64748B', 8.5)
        body(`   Perbaikan: ${gap.action}`, '#0369A1', 8.5)
      }
    }

    if (result.profileDraft) {
      section(`Contoh Ringkasan Profil Baru (${result.profileDraft.status === 'ready' ? 'Siap salin' : 'Periksa dulu'})`)
      if (result.profileDraft.beforeText.trim()) {
        body(`Sebelum: ${clip(result.profileDraft.beforeText, 240)}`, '#64748B', 8.5)
      }
      body(`Sesudah: ${result.profileDraft.afterText}`, '#0F172A', 9.5)
      if (result.profileDraft.improvementNote) {
        body(`Kenapa lebih kuat: ${result.profileDraft.improvementNote}`, '#047857', 8.5)
      }
      for (const h of result.profileDraft.highlights) body(`Periksa: "${h.text}". ${h.note}`, '#92400E', 8.5)
    }

    if ((result.minorFixes ?? []).length > 0) {
      section('Perbaikan Kecil')
      for (const fix of result.minorFixes) body(`• ${fix.text}`, '#334155', 9.5)
    }

    if (result.roleFit && !result.roleFit.tooBroad && result.roleFit.requirements.length > 0) {
      section(result.roleFit.source === 'job_description' ? 'Kecocokan dengan Lowongan' : 'Kecocokan Posisi (perkiraan umum)')
      for (const req of result.roleFit.requirements) {
        body(`• ${requirementText(req.text)}: ${MATCH_LABEL[req.match] ?? req.match}`, '#1E293B', 9.5)
        const evidence = requirementEvidence(req, entryById)
        if (evidence.length > 0) body(`   Bukti: ${evidence.join(', ')}`, '#64748B', 8.5)
        if (req.tip) body(`   Saran: ${req.tip}`, '#0369A1', 8.5)
      }
    }

    if (result.safeDrafts.length > 0) {
      section('Contoh Penulisan Ulang Berpola ARC (Siap Pakai)')
      for (const draft of result.safeDrafts) {
        const entry = entryById.get(draft.entryId)
        const label = entry ? [entry.label, entry.organization].filter(Boolean).join(' — ') : draft.entryId
        body(`${label} (${draft.status === 'ready' ? 'Siap salin' : 'Periksa dulu'})`, '#0F172A', 10.5)
        if (draft.beforeText?.trim()) {
          body(`Sebelum: ${clip(draft.beforeText)}`, '#64748B', 8.5)
        }
        for (const bullet of draft.bullets) doc.fontSize(9.5).fillColor('#1E293B').text(`• ${bullet}`, { indent: 10, lineGap: 2 })
        if (draft.improvementNote) body(`Kenapa lebih kuat: ${draft.improvementNote}`, '#047857', 8.5)
        for (const h of draft.highlights) body(`Periksa: "${h.text}". ${h.note}`, '#92400E', 8.5)
        doc.moveDown(0.45)
      }
    }

    if ((result.entryCritiques ?? []).length > 0) {
      section('Bedah Kelemahan & Cara Naik Kelas per Pengalaman')
      for (const critique of result.entryCritiques) {
        const entry = entryById.get(critique.entryId)
        const label = entry ? [entry.label, entry.organization].filter(Boolean).join(' — ') : critique.entryId
        body(label, '#0F172A', 10)
        body(`• Kuat: ${critique.whatWorks}`, '#1E293B', 8.5)
        body(`• Kelemahan/Celah: ${critique.weakness}`, '#92400E', 8.5)
        body(`• Cara naik kelas: ${critique.howToElevate}`, '#0369A1', 8.5)
        doc.moveDown(0.35)
      }
    }

    section('Todolist Kesiapan CV')
    for (const item of buildV52ChecklistItems(result)) {
      body(`${item.done ? '[v]' : '[ ]'} ${item.label}`, '#334155', 9.5)
    }

    doc.end()
  })
}
