import Image from 'next/image'
// Ikon bertema: ikon terang di tema biasa, ikon Halloween di tema Halloween (lihat theme-icons.ts).
import { SparklesIcon } from '@/components/ui/theme-icons'
import { ChartNoAxesColumnIncreasingIcon, DatabaseIcon, FileTextIcon, LockKeyholeIcon, SearchIcon, type GraphicIconComponent as LucideIcon } from '@/components/ui/illustrated-icons'
import type { ReactNode } from 'react'

type AuthMode = 'login' | 'register'

const benefits: Record<AuthMode, Array<{ icon: LucideIcon; title: string; description: string; tone: string }>> = {
  login: [
    { icon: DatabaseIcon, title: 'Kredit dan laporan terhubung', description: 'Semua kredit dan laporan tersimpan di akunmu.', tone: 'blue' },
    { icon: LockKeyholeIcon, title: 'Akses akun yang aman', description: 'Masuk dengan email yang sudah terverifikasi.', tone: 'green' },
    { icon: ChartNoAxesColumnIncreasingIcon, title: 'Progres karier tersimpan', description: 'Lanjutkan dari mana pun, kapan pun.', tone: 'purple' },
  ],
  register: [
    { icon: FileTextIcon, title: 'Simpan CV dengan aman', description: 'Kelola beberapa versi CV sesuai kebutuhan.', tone: 'blue' },
    { icon: SearchIcon, title: 'Analisis sesuai posisi tujuan', description: 'Dapatkan evaluasi CV yang lebih relevan.', tone: 'blue' },
    { icon: ChartNoAxesColumnIncreasingIcon, title: 'Pantau progres lamaran', description: 'Lihat status lamaran dan kelola proses rekrutmen.', tone: 'blue' },
  ],
}

function SignupProductIllustration() {
  return <Image src="/images/illustrations/career-builder-soft.webp" alt="" width={960} height={640} className="auth-register-illustration" sizes="(max-width: 1199px) 1px, 400px" loading="eager" unoptimized />
}

export function AuthPageShell({ mode, children }: { mode: AuthMode; children: ReactNode }) {
  const isLogin = mode === 'login'
  return (
    <section className={`auth-surface auth-surface--${mode}`}>
      <div className="auth-background-ribbon" aria-hidden="true" />
      <div className="auth-background-orbit" aria-hidden="true" />
      <div className="auth-page-grid">
        <div className={`auth-promo auth-promo--${mode}`}>
          <div className="auth-promo-copy">
            {isLogin ? <p className="auth-eyebrow"><SparklesIcon size={21} aria-hidden="true" />Langkah kecil, peluang besar</p>
              : <p className="auth-register-eyebrow"><span aria-hidden="true" />Buat akun</p>}
            <h1 className="auth-marketing-title">
              {isLogin ? <>Masuk untuk<br className="hidden sm:block" /> melanjutkan<br className="hidden sm:block" /> <span className="auth-heading-accent">perjalanan kariermu.</span></>
                : <>Mulai dari CV yang siap<br className="hidden xl:block" /> dilihat recruiter.</>}
            </h1>
            <p className="auth-marketing-description">{isLogin
              ? 'Akun digunakan untuk menghubungkan CV, kredit, proses analisis, dan laporan secara aman.'
              : 'Buat akun untuk menyimpan CV, memantau lamaran, dan menyiapkan langkah karier sesuai target posisi kamu.'}</p>
            <div className="auth-benefits">
              {benefits[mode].map(({ icon: Icon, title, description, tone }) => (
                <div key={title} className="auth-benefit">
                  <span className={`icon-tile auth-benefit-icon auth-benefit-icon--${tone}`}><Icon size={25} aria-hidden="true" className="icon-art" /></span>
                  <div><h2>{title}</h2><p>{description}</p></div>
                </div>
              ))}
            </div>
          </div>
          {isLogin ? <>
            <div className="auth-illustration-dots" aria-hidden="true" />
            <Image src="/images/illustrations/auth-login-career-soft.webp" alt="" width={1312} height={1199}
              className="auth-login-illustration" sizes="(max-width: 1199px) 1px, 470px" loading="eager" unoptimized />
          </> : <SignupProductIllustration />}
        </div>
        <div className="auth-card">{children}</div>
      </div>
    </section>
  )
}
