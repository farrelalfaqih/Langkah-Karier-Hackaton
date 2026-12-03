import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeftIcon, ExternalLinkIcon, MailIcon } from 'lucide-react'
import { z } from 'zod'

import { jobLabels } from '@/components/dashboard/JobPreviewList'
import { SaveJobButton } from '@/features/jobs/components/SaveJobButton'
import { jobUrlSchema } from '@/features/jobs/contracts/ingest-v2'
import { getJobDetailView } from '@/features/jobs/server/catalogue-view'
import { isJobSaved } from '@/features/jobs/services/saved-jobs.service'

export async function JobDetailPage({
  jobId,
  backHref,
  userId = null,
}: {
  jobId: string
  backHref: '/lowongan' | '/dashboard/lowongan'
  userId?: string | null
}) {
  const id = z.uuid().safeParse(jobId)
  if (!id.success) notFound()

  const view = await getJobDetailView(id.data)
  if (view.status === 'ready' && !view.data) notFound()

  const item = view.data
  const job = item?.payload
  const apply = jobUrlSchema.safeParse(job?.applyUrl)
  const email = z.email().safeParse(job && 'applicationEmail' in job ? job.applicationEmail : null)
  const applicationHref = apply.success
    ? apply.data
    : email.success
      ? `mailto:${email.data}?subject=${encodeURIComponent(`Lamaran ${job?.title ?? 'Pekerjaan'} — ${job?.company ?? 'Perusahaan'}`)}`
      : null
  const saved = job && userId ? await isJobSaved(userId, id.data) : false
  const loginHref = `/login?next=${encodeURIComponent(`${backHref}/${id.data}`)}`
  const applicationActionHref = userId ? applicationHref : loginHref

  return (
    <div className="mx-auto max-w-4xl">
      <Link
        href={backHref}
        className="inline-flex items-center gap-2 text-sm font-semibold text-brand-700"
      >
        <ArrowLeftIcon className="h-4 w-4" />
        Kembali ke lowongan
      </Link>

      {!job ? (
        <section className="mt-6 rounded-2xl border border-[color:var(--hx-e1ecfc)] bg-white p-8">
          <h1 className="text-2xl font-bold">Lowongan belum tersedia</h1>
          <p className="mt-3 text-sm text-[color:var(--hx-607ca7)]">
            {view.status === 'disabled'
              ? 'Katalog belum diaktifkan.'
              : 'Coba muat kembali halaman ini dalam beberapa saat.'}
          </p>
        </section>
      ) : (
        <article className="mt-6 rounded-[20px] border border-[color:var(--hx-e1ecfc)] bg-white p-6 sm:p-8">
          <div className="flex items-start justify-between gap-4">
            <h1 className="text-3xl font-extrabold tracking-tight text-[color:var(--hx-071643)]">
              {job.title}
            </h1>
            <SaveJobButton
              jobId={id.data}
              authenticated={Boolean(userId)}
              initialSaved={saved}
              loginHref={loginHref}
            />
          </div>
          <p className="mt-3 text-base font-semibold text-[color:var(--hx-405c87)]">{job.company}</p>
          <p className="mt-2 text-sm text-[color:var(--hx-607ca7)]">
            {[job.locationText, jobLabels[job.workMode], jobLabels[job.employmentType]]
              .filter(Boolean)
              .join(' · ')}
          </p>
          <div className="mt-6 border-t border-[color:var(--hx-edf2fa)] pt-6">
            <h2 className="text-lg font-bold">Deskripsi Pekerjaan</h2>
            {item?.descriptionImagePath && (
              <Image
                src={`/api/jobs/images/${id.data}`}
                alt={item.descriptionImageAlt || `Ilustrasi lowongan ${job.title} di ${job.company}`}
                width={1200}
                height={720}
                unoptimized
                className="mt-4 max-h-[520px] w-full rounded-2xl border border-[color:var(--hx-e1ecfc)] bg-[color:var(--hx-f7faff)] object-contain"
              />
            )}
            <p className="mt-4 whitespace-pre-wrap break-words text-sm leading-7 text-[color:var(--hx-405c87)]">
              {job.descriptionText}
            </p>
          </div>
          {job.skills.length > 0 && (
            <div className="mt-6">
              <h2 className="text-lg font-bold">Keahlian</h2>
              <ul className="mt-3 flex flex-wrap gap-2">
                {job.skills.map((skill, index) => (
                  <li
                    key={`${skill}-${index}`}
                    className="rounded-full bg-blue-50 px-3 py-1 text-xs text-brand-700"
                  >
                    {skill}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="mt-7">
            {applicationHref && applicationActionHref && (
              <a
                href={applicationActionHref}
                target={userId && apply.success ? '_blank' : undefined}
                rel={userId && apply.success ? 'noopener noreferrer' : undefined}
                className="inline-flex min-h-11 items-center gap-3 rounded-xl bg-brand-600 px-5 text-sm font-semibold text-white hover:bg-brand-700"
              >
                {!userId
                  ? 'Masuk untuk melamar'
                  : email.success
                    ? 'Kirim lamaran via email'
                    : 'Lamar melalui website'}
                {userId && email.success
                  ? <MailIcon className="h-4 w-4" />
                  : <ExternalLinkIcon className="h-4 w-4" />}
              </a>
            )}
          </div>
          <p className="mt-5 text-xs leading-5 text-[color:var(--hx-607ca7)]">
            {!userId && 'Detail lowongan tetap dapat dibaca tanpa akun. Masuk diperlukan saat kamu ingin melamar. '}
            Lamaran dikirim melalui kanal yang ditentukan perusahaan, bukan otomatis melalui Langkah Karier. Jangan
            memberikan pembayaran atau data sensitif sebelum memeriksa perusahaan.
          </p>
        </article>
      )}
    </div>
  )
}
