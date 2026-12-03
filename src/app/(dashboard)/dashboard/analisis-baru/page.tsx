import type { Metadata } from 'next'
import Link from 'next/link'
import { and, desc, eq, isNull } from 'drizzle-orm'
import { ArrowRightIcon, ChevronRightIcon } from 'lucide-react'
import { BarChart3Icon, FileTextIcon, LightbulbIcon, ShieldCheckIcon, TargetIcon, UserRoundIcon } from '@/components/ui/illustrated-icons'
import { DashboardHero } from '@/components/dashboard/DashboardHero'
import { AnalysisRequestForm } from '@/features/analysis/components/AnalysisRequestForm'
import { db } from '@/db'
import { resumes, resumeVersions } from '@/db/schema/resumes'
import { requireUser } from '@/features/auth/server'
import { calculateResumeCompletion } from '@/features/resume-builder/lib/defaults'
import { ResumeContentSchema } from '@/features/resume-builder/schemas/resume.schema'
import { getAnalysisCreditsPerReport } from '@/features/wallet/lib/config'
import { getCreditSummary } from '@/features/wallet/services/wallet.service'

export const metadata: Metadata = { title: 'Analisis CV Baru — Langkah Karier' }

export default async function NewAnalysisPage({ searchParams }: { searchParams: Promise<{ source?: string }> }) {
  const params = await searchParams
  const initialSource = params.source === 'builder' ? 'builder' : 'upload'
  const user = await requireUser('/dashboard/analisis-baru')
  const credits = await getCreditSummary(user.id)
  const creditsPerReport = getAnalysisCreditsPerReport()
  const resumeRows = await db
    .select({ id: resumes.id, title: resumes.title, updatedAt: resumes.updatedAt })
    .from(resumes)
    .where(and(eq(resumes.userId, user.id), isNull(resumes.deletedAt)))
    .orderBy(desc(resumes.updatedAt))

  const resumeOptions = (await Promise.all(resumeRows.map(async (resume) => {
    const [latest] = await db
      .select({ content: resumeVersions.content })
      .from(resumeVersions)
      .where(eq(resumeVersions.resumeId, resume.id))
      .orderBy(desc(resumeVersions.versionNumber))
      .limit(1)
    const parsed = ResumeContentSchema.safeParse(latest?.content)
    if (!parsed.success) return null
    return {
      id: resume.id,
      title: resume.title,
      targetRole: parsed.data.target.role,
      careerLevel: parsed.data.target.careerLevel,
      completion: calculateResumeCompletion(parsed.data),
      updatedAt: resume.updatedAt.toISOString(),
    }
  }))).filter((resume) => resume !== null)

  return (
    <div className="mx-auto max-w-[1540px]">
      <DashboardHero
        eyebrowIcon={<FileTextIcon className="h-4 w-4 shrink-0" aria-hidden="true" />}
        eyebrow="Analisis CV Langkah Karier"
        title="Pilih CV untuk dianalisis"
        description={`Isi target posisi dan konteks kariermu, lalu gunakan ${creditsPerReport} Kredit untuk memulai.`}
        quote="CV yang lebih baik, peluang lebih besar untuk kariermu!"
        illustration={{ src: '/images/illustrations/career-analysis-soft.webp', alt: '', width: 960, height: 640 }}
      />

      <div className="mt-4 grid gap-2 md:grid-cols-3">
        {[
          { number: '1', icon: FileTextIcon, title: 'Pilih CV', description: 'Unggah PDF atau gunakan CV Saya.' },
          { number: '2', icon: UserRoundIcon, title: 'Periksa kredit', description: 'Paket, voucher, dan bonus kampanye tersedia.' },
          { number: '3', icon: ShieldCheckIcon, title: 'Mulai analisis', description: 'Kredit hanya terpakai jika analisis berhasil.' },
        ].map((step, index) => (
          <div key={step.number} className="flex min-h-[88px] items-center gap-3 rounded-2xl border border-[color:var(--hx-dce9fb)] bg-white px-4 py-3 shadow-[0_4px_18px_rgba(35,90,165,.035)]">
            <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full ${index === 0 ? 'bg-brand-600 text-white' : 'bg-[color:var(--hx-e8f1ff)] text-brand-700'}`}><step.icon className="h-6 w-6" /></span>
            <div className="min-w-0 flex-1"><p className="text-sm font-bold text-[color:var(--hx-091b4a)]">{step.number}. {step.title}</p><p className="mt-0.5 text-xs leading-4 text-[color:var(--hx-607ca7)]">{step.description}</p></div>
            {index < 2 && <ChevronRightIcon className="hidden h-5 w-5 shrink-0 text-[color:var(--hx-6b85b6)] md:block" />}
          </div>
        ))}
      </div>

      <div className="mt-4 grid items-start gap-4 xl:grid-cols-[minmax(0,2.75fr)_minmax(285px,1fr)]">
        <AnalysisRequestForm creditBalance={credits.totalCredits} creditsPerReport={creditsPerReport} resumeOptions={resumeOptions} initialSource={initialSource} />
        <aside className="space-y-3">
          <section className="rounded-2xl border border-[color:var(--hx-dce9fb)] bg-white p-3.5 shadow-[0_8px_24px_rgba(35,90,165,.035)]">
            <div className="rounded-xl bg-gradient-to-br from-[color:var(--hx-eafbf5)] to-[color:var(--hx-f4fffb)] p-3.5">
              <h2 className="flex items-center gap-2 text-sm font-bold text-[color:var(--hx-091b4a)]"><span className="icon-tile flex h-9 w-9 items-center justify-center rounded-full bg-[color:var(--hx-d8f5ea)] text-emerald-600"><TargetIcon className="icon-art h-5 w-5" /></span>Yang akan kamu dapatkan</h2>
              <div className="mt-4 space-y-4">
                <div className="flex gap-3"><span className="icon-tile flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[color:var(--hx-d3f4e8)] text-emerald-600"><TargetIcon className="icon-art h-5 w-5" /></span><div><p className="text-xs font-bold text-[color:var(--hx-091b4a)]">Skor & evaluasi CV</p><p className="mt-1 text-[11px] leading-4 text-[color:var(--hx-647893)]">Mengetahui kekuatan dan area yang perlu ditingkatkan.</p></div></div>
                <div className="flex gap-3"><span className="icon-tile flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-amber-500"><LightbulbIcon className="icon-art h-5 w-5" /></span><div><p className="text-xs font-bold text-[color:var(--hx-091b4a)]">Rekomendasi perbaikan</p><p className="mt-1 text-[11px] leading-4 text-[color:var(--hx-647893)]">Saran konkret dan mudah diterapkan.</p></div></div>
                <div className="flex gap-3"><span className="icon-tile flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[color:var(--hx-d3f4e8)] text-emerald-600"><BarChart3Icon className="icon-art h-5 w-5" /></span><div><p className="text-xs font-bold text-[color:var(--hx-091b4a)]">Kecocokan dengan posisi</p><p className="mt-1 text-[11px] leading-4 text-[color:var(--hx-647893)]">Analisis kesesuaian CV dengan posisi yang kamu incar.</p></div></div>
              </div>
            </div>
          </section>
          <section className="rounded-2xl border border-[color:var(--hx-dce9fb)] bg-white p-4 shadow-[0_8px_24px_rgba(35,90,165,.035)]">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[color:var(--hx-091b4a)]"><span className="icon-tile flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[color:var(--hx-e8f1ff)] text-brand-600"><TargetIcon className="icon-art h-5 w-5" /></span>Kenapa perlu isi posisi yang dilamar?</h2>
            <p className="mt-3 text-xs leading-5 text-[color:var(--hx-647893)]">Agar analisis lebih relevan dan memberikan saran yang sesuai dengan bidang dan level kariermu.</p>
          </section>
          <section className="rounded-2xl border border-[color:var(--hx-dce9fb)] bg-white p-4 shadow-[0_8px_24px_rgba(35,90,165,.035)]">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[color:var(--hx-091b4a)]"><span className="icon-tile flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[color:var(--hx-e8f1ff)] text-brand-600"><LightbulbIcon className="icon-art h-5 w-5" /></span>Tips agar hasil lebih akurat</h2>
            <ol className="mt-3 space-y-2.5">
              {['Gunakan CV versi terbaru', 'Sesuaikan dengan posisi tujuan', 'Sertakan deskripsi pekerjaan jika ada', 'Kredit dikembalikan otomatis jika layanan AI gagal'].map((tip, index) => <li key={tip} className="flex items-start gap-2 text-[11px] leading-4 text-[color:var(--hx-40547b)]"><span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[color:var(--hx-e8f1ff)] font-bold text-brand-700">{index + 1}</span>{tip}</li>)}
            </ol>
          </section>
          <section className="rounded-2xl border border-[color:var(--hx-dce9fb)] bg-gradient-to-br from-[color:var(--hx-eef6ff)] to-[color:var(--hx-eaf3ff)] p-4 shadow-[0_8px_24px_rgba(35,90,165,.035)]">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[color:var(--hx-091b4a)]"><span className="icon-tile flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[color:var(--hx-dceaff)] text-brand-600"><ShieldCheckIcon className="icon-art h-5 w-5" /></span>Data kamu aman</h2>
            <p className="mt-2 pl-11 text-[11px] leading-5 text-[color:var(--hx-647893)]">File CV hanya dipakai untuk proses analisis dan tidak dibagikan ke pihak lain. Laporan analisis dan teks CV disimpan selama akunmu aktif; file PDF CV dihapus 7 hari setelah analisis selesai. Kamu bisa menghapus laporan atau akunmu kapan saja.</p>
            <Link href="/#faq" className="mt-3 inline-flex items-center gap-1 pl-11 text-xs font-semibold text-brand-700 hover:underline">Pelajari lebih lanjut <ArrowRightIcon className="h-4 w-4" /></Link>
          </section>
          <p className="dashboard-handwriting py-5 text-center text-xl leading-5 text-brand-700">Karier impianmu bisa dimulai dari sini</p>
        </aside>
      </div>
    </div>
  )
}
