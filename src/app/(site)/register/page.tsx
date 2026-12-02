import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { MailCheckIcon } from '@/components/ui/illustrated-icons'
import { AuthForm } from '@/features/auth/components/AuthForm'
import { AuthPageShell } from '@/features/auth/components/AuthPageShell'
import { getCurrentUser } from '@/features/auth/server'
import { safeAuthNext } from '@/features/auth/utils/auth-navigation'
import { getTurnstileClientConfig } from '@/features/auth/security/turnstile'
import { isGoogleOAuthConfigured } from '@/lib/auth/google-oauth'

export const metadata: Metadata = {
  title: 'Daftar — Langkah Karier',
  robots: {
    index: false,
    follow: false,
  },
}

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const user = await getCurrentUser()
  const { next } = await searchParams
  if (user) redirect(safeAuthNext(next))
  const turnstile = getTurnstileClientConfig()

  return (
    <AuthPageShell mode="register">
        <h2 className="auth-card-title">Daftar Langkah Karier</h2>
        <p className="auth-card-description">Lengkapi data berikut untuk membuat akun.</p>
        <AuthForm
          mode="register"
          nextPath={next}
          turnstileRequired={turnstile.enabled}
          turnstileSiteKey={turnstile.siteKey}
          googleEnabled={isGoogleOAuthConfigured()}
        />
        <div className="auth-register-note"><MailCheckIcon size={18} aria-hidden="true" /><p>Verifikasi email setelah mendaftar. Jika belum terlihat, periksa folder Spam atau Junk.</p></div>
    </AuthPageShell>
  )
}
