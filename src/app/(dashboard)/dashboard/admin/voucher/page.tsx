import type { Metadata } from 'next'
import { desc } from 'drizzle-orm'

import { db } from '@/db'
import { analysisCreditVouchers } from '@/db/schema/wallet'
import { VoucherAdminPanel } from '@/features/admin/components/VoucherAdminPanel'
import { requireAdmin } from '@/features/auth/server'
import { CareerBanner } from '@/components/ui/career-banner'

export const metadata: Metadata = { title: 'Kelola Voucher — Langkah Karier' }

export default async function VoucherAdminPage() {
  await requireAdmin()
  const vouchers = await db.select({ id: analysisCreditVouchers.id, name: analysisCreditVouchers.name, codeHint: analysisCreditVouchers.codeHint, rewardType: analysisCreditVouchers.rewardType, creditQuantity: analysisCreditVouchers.creditQuantity, subscriptionDays: analysisCreditVouchers.subscriptionDays, maxRedemptions: analysisCreditVouchers.maxRedemptions, redemptionCount: analysisCreditVouchers.redemptionCount, status: analysisCreditVouchers.status, startsAt: analysisCreditVouchers.startsAt, expiresAt: analysisCreditVouchers.expiresAt }).from(analysisCreditVouchers).orderBy(desc(analysisCreditVouchers.createdAt)).limit(100)
  return <div className="mx-auto max-w-[1180px] space-y-6"><CareerBanner kind="admin" title="Voucher & Kampanye" description="Buat voucher Kredit atau akses Langkah Go dan atur kuota penukarannya." /><VoucherAdminPanel initialVouchers={vouchers} /></div>
}
