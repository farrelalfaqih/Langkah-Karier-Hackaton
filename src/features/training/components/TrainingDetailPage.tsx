import Image from 'next/image'
import Link from 'next/link'
import { ArrowLeft, ExternalLink, Laptop, MapPin } from 'lucide-react'
// Ikon bertema: ikon terang di tema biasa, ikon Halloween di tema Halloween (lihat theme-icons.ts).
import { Award, CalendarDays, Clock3, GraduationCap } from '@/components/ui/theme-icons'

import { trainingCategoryLabels, trainingModeLabels } from '@/features/training/admin'
import type { PublicTrainingProgram } from '@/features/training/service'

const rupiah = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })
const date = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })

export function TrainingDetailPage({
  program,
  authenticated,
  basePath = '/bootcamp',
}: {
  program: PublicTrainingProgram
  authenticated: boolean
  basePath?: '/bootcamp' | '/dashboard/bootcamp'
}) {
  const loginHref = `/login?next=${encodeURIComponent(`${basePath}/${program.slug}`)}`
  return <div className="mx-auto max-w-5xl">
    <Link href={basePath} className="inline-flex items-center gap-2 text-sm font-bold text-brand-700"><ArrowLeft className="h-4 w-4" />Kembali ke daftar program</Link>
    <article className="mt-5 overflow-hidden rounded-[24px] border border-[color:var(--hx-dce8f8)] bg-white">
      {program.imageUrl && <div className="relative aspect-[16/7] w-full bg-[color:var(--hx-edf5ff)]"><Image src={program.imageUrl} alt={program.imageAlt || `Poster ${program.title}`} fill priority unoptimized className="object-contain" /></div>}
      <div className="p-6 sm:p-9">
        <div className="flex flex-wrap gap-2"><span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-brand-700">{trainingCategoryLabels[program.category as keyof typeof trainingCategoryLabels]}</span><span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">{program.feeType === 'free' ? 'Gratis' : rupiah.format(program.priceAmount ?? 0)}</span></div>
        <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-[color:var(--hx-071643)] sm:text-4xl">{program.title}</h1><p className="mt-2 text-lg font-semibold text-[color:var(--hx-405c87)]">{program.providerName}</p>
        <div className="mt-6 grid gap-3 rounded-2xl bg-[color:var(--hx-f6f9ff)] p-5 text-sm text-[color:var(--hx-405c87)] sm:grid-cols-2">
          <p className="flex items-center gap-2">{program.deliveryMode === 'online' ? <Laptop className="h-5 w-5 text-brand-600" /> : <MapPin className="h-5 w-5 text-brand-600" />}<strong>{trainingModeLabels[program.deliveryMode as keyof typeof trainingModeLabels]}</strong>{program.deliveryMode !== 'online' && program.locationText ? ` · ${program.locationText}` : ''}</p>
          <p className="flex items-center gap-2"><Clock3 className="h-5 w-5 text-brand-600" /><strong>Durasi:</strong> {program.durationText}</p>
          <p className="flex items-center gap-2"><CalendarDays className="h-5 w-5 text-brand-600" /><strong>Batas daftar:</strong> {date.format(new Date(program.registrationDeadline))}</p>
          <p className="flex items-center gap-2"><GraduationCap className="h-5 w-5 text-brand-600" /><strong>Level:</strong> {program.level === 'all' ? 'Semua level' : program.level}</p>
          {program.startAt && <p className="flex items-center gap-2"><CalendarDays className="h-5 w-5 text-brand-600" /><strong>Mulai:</strong> {date.format(new Date(program.startAt))}</p>}
          {program.certificateAvailable && <p className="flex items-center gap-2"><Award className="h-5 w-5 text-brand-600" /><strong>Sertifikat tersedia</strong></p>}
        </div>
        {program.topics.length > 0 && <div className="mt-7"><h2 className="text-lg font-bold">Topik yang dipelajari</h2><ul className="mt-3 flex flex-wrap gap-2">{program.topics.map((topic) => <li key={topic} className="rounded-full bg-blue-50 px-3 py-1.5 text-xs font-semibold text-brand-700">{topic}</li>)}</ul></div>}
        <div className="mt-7 border-t border-[color:var(--hx-edf2fa)] pt-7"><h2 className="text-xl font-bold">Tentang program</h2><p className="mt-4 whitespace-pre-wrap break-words text-sm leading-7 text-[color:var(--hx-405c87)]">{program.description}</p></div>
        <a href={authenticated ? program.registrationUrl : loginHref} target={authenticated ? '_blank' : undefined} rel={authenticated ? 'noopener noreferrer' : undefined} className="mt-8 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-brand-600 px-6 text-sm font-bold text-white hover:bg-brand-700">{authenticated ? 'Daftar di situs penyelenggara' : 'Masuk untuk mendaftar'} <ExternalLink className="h-4 w-4" /></a>
        <p className="mt-4 text-xs leading-5 text-[color:var(--hx-607ca7)]">Pendaftaran dan pembayaran dilakukan pada kanal resmi penyelenggara. Langkah Karier tidak meminta transfer di luar informasi yang tercantum pada halaman resmi program.</p>
      </div>
    </article>
  </div>
}
