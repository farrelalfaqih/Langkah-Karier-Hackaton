import type { Metadata } from 'next'
import { eq } from 'drizzle-orm'
import { db } from '@/db'
import { users } from '@/db/schema/auth'
import { DashboardShell } from '@/components/dashboard/DashboardShell'
import { isAdminEmail, requireUser } from '@/features/auth/server'

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
  },
}

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser('/dashboard')
  const account = await db
    .select({ fullName: users.fullName })
    .from(users)
    .where(eq(users.id, user.id))
    .limit(1)

  return (
    <DashboardShell email={user.email} fullName={account[0]?.fullName} isAdmin={isAdminEmail(user.email)}>
      {children}
    </DashboardShell>
  )
}
