'use client'

import Link from 'next/link'
import { InfoIcon } from 'lucide-react'
import * as React from 'react'

import { DashboardHero } from '@/components/dashboard/DashboardHero'
import {
  CalendarDaysIcon,
  CrownIcon,
  LockKeyholeIcon,
  ShieldCheckIcon,
  SmartphoneIcon,
  UserRoundIcon,
} from '@/components/ui/illustrated-icons'
import { AccountIdentitySection } from './sections/AccountIdentitySection'
import { DeleteAccountSection } from './sections/DeleteAccountSection'
import { GoogleConnectionSection } from './sections/GoogleConnectionSection'
import { LeaderboardSection } from './sections/LeaderboardSection'
import { PasswordSecuritySection } from './sections/PasswordSecuritySection'
import { formatDate } from './sections/shared'

interface ProfileSettingsFormProps {
  account: {
    fullName: string
    email: string
    emailVerified: boolean
    updatedAt: string
  }
  leaderboard?: {
    visible: boolean
    alias: string | null
  }
  plan: {
    name: string
    active: boolean
    validUntil: string | null
  }
  pendingEmail: {
    email: string
    expiresAt: string
  } | null
  googleAccount: {
    linked: boolean
    hasPassword: boolean
    available: boolean
  }
  googleNotice: {
    kind: 'connected' | 'error'
    message: string | null
  } | null
  creditBalance?: number
  isAdmin?: boolean
}

export function ProfileSettingsForm({
  account,
  leaderboard = { visible: false, alias: null },
  plan,
  pendingEmail: initialPendingEmail,
  googleAccount,
  googleNotice,
  creditBalance = 0,
  isAdmin = false,
}: ProfileSettingsFormProps) {
  const [savedFullName, setSavedFullName] = React.useState(account.fullName)
  const [updatedAt, setUpdatedAt] = React.useState(account.updatedAt)
  const [hasPassword, setHasPassword] = React.useState(googleAccount.hasPassword)

  const initial = (savedFullName || account.email).charAt(0).toUpperCase()

  return (
    <div className="mx-auto max-w-[1540px] pb-8">
      <DashboardHero
        eyebrowIcon={<UserRoundIcon className="h-4 w-4 shrink-0" aria-hidden="true" />}
        eyebrow="Akun Langkah Karier"
        title="Profil Saya"
        description="Kelola informasi akun, tampilan leaderboard, dan keamanan akunmu agar pengalamanmu di Langkah Karier tetap lancar."
        quote="Pastikan data akunmu selalu terbaru dan aman!"
        illustration={{ src: '/images/illustrations/career-security-soft.webp', alt: '', width: 960, height: 640 }}
      />

      {googleNotice?.kind === 'connected' && (
        <div role="status" className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">
          Akun Google berhasil ditautkan. Sekarang kamu bisa masuk dengan Google atau email dan password.
        </div>
      )}

      {googleNotice?.kind === 'error' && (
        <div role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
          {googleNotice.message ?? 'Akun Google belum berhasil ditautkan.'}
        </div>
      )}

      <div className="mt-4 grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_330px]">
        <div className="space-y-4">
          <AccountIdentitySection
            email={account.email}
            emailVerified={account.emailVerified}
            savedFullName={savedFullName}
            initialPendingEmail={initialPendingEmail}
            onProfileUpdated={({ fullName, updatedAt: nextUpdatedAt }) => {
              setSavedFullName(fullName)
              if (nextUpdatedAt) setUpdatedAt(nextUpdatedAt)
            }}
          />

          <LeaderboardSection
            initialVisible={leaderboard.visible}
            initialAlias={leaderboard.alias}
            onUpdatedAt={(nextUpdatedAt) => {
              if (nextUpdatedAt) setUpdatedAt(nextUpdatedAt)
            }}
          />

          {googleAccount.available && (
            <GoogleConnectionSection
              email={account.email}
              initialLinked={googleAccount.linked}
              hasPassword={hasPassword}
            />
          )}

          <PasswordSecuritySection
            hasPassword={hasPassword}
            onPasswordSet={() => setHasPassword(true)}
          />

          <DeleteAccountSection
            email={account.email}
            creditBalance={creditBalance}
            plan={plan}
            isAdmin={isAdmin}
          />
        </div>

        <aside className="space-y-4">
          <section className="rounded-2xl border border-[color:var(--hx-dce6f3)] bg-white p-6 shadow-[0_12px_35px_rgba(42,80,140,.06)]">
            <div className="flex items-center gap-4">
              <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-600 to-blue-500 text-2xl font-bold text-white shadow-lg shadow-blue-200">{initial}</span>
              <div className="min-w-0">
                <p className="truncate text-lg font-extrabold text-[color:var(--hx-142754)]">{savedFullName}</p>
                <p className="truncate text-sm text-[color:var(--hx-6b7c98)]">{account.email}</p>
              </div>
            </div>

            <div className="mt-6 border-t border-[color:var(--hx-e4eaf3)] pt-5">
              <div className="flex gap-3">
                <span className="icon-tile flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600"><ShieldCheckIcon className="icon-art h-5 w-5" /></span>
                <div><p className="text-sm font-bold text-[color:var(--hx-21345b)]">{account.emailVerified ? 'Email Terverifikasi' : 'Email Belum Terverifikasi'}</p><p className="mt-1 text-xs leading-5 text-[color:var(--hx-71819b)]">{account.emailVerified ? 'Email akunmu sudah terverifikasi.' : 'Selesaikan verifikasi email akunmu.'}</p></div>
              </div>
            </div>

            <div className="mt-5 border-t border-[color:var(--hx-e4eaf3)] pt-5">
              <div className="flex gap-3">
                <span className="icon-tile flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600"><CrownIcon className="icon-art h-5 w-5" /></span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-[color:var(--hx-21345b)]">Status {plan.name}</p>
                  <p className="mt-1 text-xs leading-5 text-[color:var(--hx-71819b)]">{plan.active ? `Aktif${plan.validUntil ? ` sampai ${formatDate(plan.validUntil)}` : ''}` : 'Belum aktif'}</p>
                  <Link href="/dashboard/saldo" className="mt-2 inline-flex text-xs font-bold text-brand-700 hover:text-brand-800">Lihat Paket →</Link>
                </div>
              </div>
            </div>

            <div className="mt-5 border-t border-[color:var(--hx-e4eaf3)] pt-5">
              <div className="flex gap-3">
                <span className="icon-tile flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[color:var(--hx-edf4ff)] text-brand-600"><CalendarDaysIcon className="icon-art h-5 w-5" /></span>
                <div><p className="text-sm font-bold text-[color:var(--hx-21345b)]">Terakhir Diperbarui</p><p className="mt-1 text-xs leading-5 text-[color:var(--hx-71819b)]">{formatDate(updatedAt)}</p></div>
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-[color:var(--hx-dce6f3)] bg-white p-5 shadow-[0_12px_35px_rgba(42,80,140,.05)]">
            <div className="flex items-center gap-3">
              <span className="icon-tile flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                <InfoIcon className="icon-art h-5 w-5" />
              </span>
              <div>
                <h2 className="text-sm font-extrabold text-[color:var(--hx-142754)]">Tips Keamanan Akun</h2>
                <p className="mt-0.5 text-[10px] text-[color:var(--hx-8290a7)]">Jaga akunmu tetap aman.</p>
              </div>
            </div>

            <div className="mt-4 divide-y divide-[color:var(--hx-edf1f7)]">
              <div className="flex gap-3 py-3 first:pt-0">
                <span className="icon-tile flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600"><ShieldCheckIcon className="icon-art h-4 w-4" /></span>
                <div><p className="text-xs font-bold text-[color:var(--hx-21345b)]">Gunakan password yang kuat</p><p className="mt-1 text-[10px] leading-4 text-[color:var(--hx-71819b)]">Kombinasikan huruf, angka, dan simbol.</p></div>
              </div>
              <div className="flex gap-3 py-3">
                <span className="icon-tile flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600"><LockKeyholeIcon className="icon-art h-4 w-4" /></span>
                <div><p className="text-xs font-bold text-[color:var(--hx-21345b)]">Jangan bagikan informasi login</p><p className="mt-1 text-[10px] leading-4 text-[color:var(--hx-71819b)]">Termasuk password dan kode verifikasi.</p></div>
              </div>
              <div className="flex gap-3 py-3 last:pb-0">
                <span className="icon-tile flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-600"><SmartphoneIcon className="icon-art h-4 w-4" /></span>
                <div><p className="text-xs font-bold text-[color:var(--hx-21345b)]">Selalu perbarui email dan data</p><p className="mt-1 text-[10px] leading-4 text-[color:var(--hx-71819b)]">Pastikan email dan perangkatmu tetap aktif.</p></div>
              </div>
            </div>
          </section>
        </aside>
      </div>
    </div>
  )
}
