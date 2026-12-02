import Link from 'next/link'
import Image from 'next/image'
import { Camera, Mail } from 'lucide-react'
// Ikon bertema: ikon terang di tema biasa, ikon Halloween di tema Halloween (lihat theme-icons.ts).
import { ClipboardList } from '@/components/ui/theme-icons'
import { SiteHeader } from '@/components/layout/SiteHeader'
import { ThemeToggle } from '@/components/ui/theme-toggle'
import SectionLink from '@/components/layout/SectionLink'
import {
  complaintFormUrl,
  instagramHandle,
  instagramUrl,
  supportEmail,
  supportEmailHref,
} from '@/lib/site-contact'

export default function SiteLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />

      <main className="flex-1">
        {children}
      </main>

      <footer className="border-t border-[color:var(--hx-e8eef7)] bg-[color:var(--hx-fbfdff)] print:hidden">
        <div className="mx-auto grid max-w-7xl gap-10 px-6 py-12 sm:grid-cols-2 lg:grid-cols-[1.3fr_.8fr_.9fr_1.05fr] lg:px-12">

          <div>
            <Link
              href="/"
              aria-label="Langkah Karier — Beranda"
            >
              <Image
                src="/images/brand/logo-langkah-karier.svg"
                alt="Langkah Karier"
                width={520}
                height={180}
                className="h-auto w-36 halloween:hidden!"
                unoptimized
              />
              <Image
                src="/images/brand/logo-langkah-karier-halloween.svg"
                alt="Langkah Karier"
                width={520}
                height={180}
                className="hidden h-auto w-36 halloween:block"
                unoptimized
              />
            </Link>

            <p className="mt-4 max-w-sm text-sm leading-6 text-slate-600">
              Cek CV, susun CV profesional, latihan tryout, dan kelola
              lamaranmu dalam satu tempat.
            </p>
          </div>

          <div>
            <p className="text-sm font-bold text-heading">
              Produk
            </p>

            <div className="mt-4 flex flex-col gap-2.5 text-sm text-slate-600">
              <Link
                href="/analisis-cv"
                className="whitespace-nowrap hover:text-brand-600"
              >
                Analisis CV
              </Link>

              <Link
                href="/buat-cv"
                className="whitespace-nowrap hover:text-brand-600"
              >
                Buat CV
              </Link>

              <Link
                href="/tracker-lamaran"
                className="whitespace-nowrap hover:text-brand-600"
              >
                Tracker Lamaran
              </Link>
            </div>
          </div>

          <div>
            <p className="text-sm font-bold text-heading">
              Program &amp; Panduan
            </p>

            <div className="mt-4 flex flex-col gap-2.5 text-sm text-slate-600">
              <Link
                href="/tryout"
                className="whitespace-nowrap hover:text-brand-600"
              >
                Tryout &amp; Psikotes
              </Link>

              <Link
                href="/bootcamp"
                className="whitespace-nowrap hover:text-brand-600"
              >
                Bootcamp &amp; Pelatihan
              </Link>

              <Link
                href="/blog"
                className="whitespace-nowrap hover:text-brand-600"
              >
                Blog Karier
              </Link>
            </div>
          </div>

          <div>
            <p className="text-sm font-bold text-heading">
              Hubungi kami
            </p>

            <div className="mt-4 flex flex-col gap-3 text-sm text-slate-600">
              <a
                href={supportEmailHref}
                className="flex items-start gap-2.5 hover:text-brand-600"
              >
                <Mail className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  <span className="block font-semibold text-[color:var(--hx-314b72)]">
                    Email kami
                  </span>
                  <span className="mt-0.5 block break-all">{supportEmail}</span>
                </span>
              </a>

              <a
                href={instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-start gap-2.5 hover:text-brand-600"
              >
                <Camera className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  <span className="block font-semibold text-[color:var(--hx-314b72)]">
                    Instagram kami
                  </span>
                  <span className="mt-0.5 block">{instagramHandle}</span>
                </span>
              </a>

              <a
                href={complaintFormUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-start gap-2.5 hover:text-brand-600"
              >
                <ClipboardList className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  <span className="block font-semibold text-[color:var(--hx-314b72)]">
                    Form Pengaduan dan Kendala
                  </span>
                  <span className="mt-0.5 block">Isi form laporan online</span>
                </span>
              </a>
            </div>
          </div>

        </div>

        <div className="flex flex-col items-center justify-center gap-2 border-t border-[color:var(--hx-e8eef7)] px-6 py-5 text-center text-xs text-slate-500 sm:flex-row sm:gap-4">
          <span>
            © {new Date().getFullYear()} Langkah Karier. Dibuat untuk langkah
            karier yang lebih baik.
          </span>
          <SectionLink
            sectionId="tentang"
            className="font-semibold text-slate-600 hover:text-brand-600"
          >
            Tentang Kami
          </SectionLink>
          <Link href="/privasi" className="font-semibold text-slate-600 hover:text-brand-600">
            Kebijakan Privasi
          </Link>
          <ThemeToggle />
        </div>
      </footer>
    </div>
  )
}
