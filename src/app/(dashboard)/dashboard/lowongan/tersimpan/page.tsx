import Link from 'next/link'
import { ArrowLeft, Bookmark } from 'lucide-react'
// Ikon bertema: ikon terang di tema biasa, ikon Halloween di tema Halloween (lihat theme-icons.ts).
import { BriefcaseBusiness } from '@/components/ui/theme-icons'

import { DashboardHero } from '@/components/dashboard/DashboardHero'
import { JobPreviewList } from '@/components/dashboard/JobPreviewList'
import { requireUser } from '@/features/auth/server'
import { listSavedJobs } from '@/features/jobs/services/saved-jobs.service'

export const dynamic = 'force-dynamic'

export default async function SavedJobsPage() {
  const user = await requireUser('/dashboard/lowongan/tersimpan')
  const items = await listSavedJobs(user.id)
  const savedJobIds = new Set(items.map((item) => item.id))

  return (
    <div className="mx-auto max-w-5xl">
      <Link
        href="/dashboard/lowongan"
        className="inline-flex items-center gap-2 text-sm font-semibold text-brand-700"
      >
        <ArrowLeft className="h-4 w-4" />
        Kembali ke katalog
      </Link>

      <DashboardHero
        className="mt-4"
        eyebrowIcon={<BriefcaseBusiness className="h-4 w-4 shrink-0" aria-hidden="true" />}
        eyebrow="Lowongan Kerja Langkah Karier"
        title="Lowongan Tersimpan"
        description="Simpan peluang yang ingin kamu pertimbangkan. Lowongan tersimpan tidak dihitung sebagai lamaran sampai kamu benar-benar melamar."
        quote="Simpan posisi incaranmu dan lamar dengan CV terbaik!"
        illustration={{ src: '/images/illustrations/career-applications-soft.webp', alt: '', width: 960, height: 640 }}
      />

      <section className="mt-5 overflow-hidden rounded-[20px] border border-[color:var(--hx-dce8f8)] bg-white">
        <div className="border-b border-[color:var(--hx-edf2fa)] px-5 py-4 sm:px-6">
          <p className="text-sm font-bold text-[color:var(--hx-405778)]">
            {items.length.toLocaleString('id-ID')} lowongan aktif tersimpan
          </p>
        </div>
        {items.length > 0 ? (
          <JobPreviewList
            items={items}
            status="ready"
            detailBasePath="/dashboard/lowongan"
            showSaveAction
            authenticated
            savedJobIds={savedJobIds}
            refreshAfterSaveChange
          />
        ) : (
          <div className="flex min-h-64 flex-col items-center justify-center px-6 py-10 text-center">
            <Bookmark className="h-10 w-10 text-[color:var(--hx-8ba9d5)]" />
            <h2 className="mt-4 text-lg font-extrabold text-[color:var(--hx-091b4a)]">
              Belum ada lowongan tersimpan
            </h2>
            <p className="mt-2 max-w-sm text-sm leading-6 text-[color:var(--hx-607596)]">
              Pilih ikon simpan pada katalog agar peluang yang menarik mudah ditemukan kembali.
            </p>
            <Link
              href="/dashboard/lowongan"
              className="mt-5 inline-flex min-h-11 items-center rounded-xl bg-[color:var(--hx-1764ee)] px-5 text-sm font-bold text-white"
            >
              Cari lowongan
            </Link>
          </div>
        )}
      </section>
    </div>
  )
}
