import type { Metadata } from 'next'
import { DashboardShell } from '@/components/dashboard/DashboardShell'
import { isAdminEmail, requireSessionUser } from '@/features/auth/server'

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
  },
}

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await requireSessionUser('/dashboard')

  return (
    <DashboardShell email={user.email} fullName={user.fullName} isAdmin={isAdminEmail(user.email)}>
      {children}
    </DashboardShell>
  )
}
