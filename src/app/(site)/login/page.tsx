import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ShieldCheckIcon } from '@/components/ui/illustrated-icons'

import { AuthForm } from '@/features/auth/components/AuthForm'
import { AuthPageShell } from '@/features/auth/components/AuthPageShell'
import { getCurrentUser } from '@/features/auth/server'
import { safeAuthNext } from '@/features/auth/utils/auth-navigation'
import { getTurnstileClientConfig } from '@/features/auth/security/turnstile'
import { isGoogleOAuthConfigured } from '@/lib/auth/google-oauth'

export const metadata: Metadata = {
  title: 'Masuk — Langkah Karier',
  robots: {
    index: false,
    follow: false,
  },
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{
    next?: string
    error?: string
    verified?: string
    alreadyVerified?: string
    emailChanged?: string
    passwordChanged?: string
  }>
}) {
  const user = await getCurrentUser()
  const { next, error, verified, alreadyVerified, emailChanged, passwordChanged } = await searchParams

  if (user) {
    redirect(safeAuthNext(next))
  }

  const turnstile = getTurnstileClientConfig()

  return (
    <AuthPageShell mode="login">
        <p className="auth-card-eyebrow">
          Selamat datang kembali
        </p>

        <h2 className="auth-card-title">
          Masuk ke Langkah Karier
        </h2>

        <p className="auth-card-description">
          Gunakan email dan password yang sudah terdaftar untuk melanjutkan.
        </p>

        {error && (
          <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm leading-5 text-red-700">
            {error}
          </p>
        )}

        {(verified === '1' || alreadyVerified === '1' || emailChanged === '1' || passwordChanged === '1') && (
          <p role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm leading-5 text-emerald-700">
            {emailChanged === '1'
              ? 'Email baru berhasil dikonfirmasi. Silakan masuk menggunakan email baru.'
              : passwordChanged === '1'
                ? 'Password berhasil diperbarui. Silakan masuk menggunakan password baru.'
                : alreadyVerified === '1'
                  ? 'Email kamu sudah terverifikasi sebelumnya. Silakan masuk.'
                  : 'Email berhasil diverifikasi. Silakan masuk ke akunmu.'}
          </p>
        )}

        <AuthForm
          mode="login"
          nextPath={next}
          turnstileRequired={turnstile.enabled}
          turnstileSiteKey={turnstile.siteKey}
          googleEnabled={isGoogleOAuthConfigured()}
        />

        <div className="mt-3 text-center">
          <Link
            href="/auth/forgot-password"
            className="text-sm font-medium text-brand-600 hover:text-brand-700"
          >
            Lupa password?
          </Link>
        </div>
        <div className="auth-security-note">
          <span><ShieldCheckIcon size={24} aria-hidden="true" /></span>
          <div><h3>Akunmu aman bersama kami</h3><p>Gunakan email terverifikasi dan jangan bagikan password atau kode verifikasi kepada siapa pun.</p></div>
        </div>
    </AuthPageShell>
  )
}
