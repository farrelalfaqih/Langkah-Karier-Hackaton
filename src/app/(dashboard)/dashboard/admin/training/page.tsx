import type { Metadata } from 'next'
import { desc } from 'drizzle-orm'

import { CareerBanner } from '@/components/ui/career-banner'
import { db } from '@/db'
import { trainingPrograms } from '@/db/schema/training'
import { TrainingAdminPanel, type AdminTrainingProgram } from '@/features/admin/components/TrainingAdminPanel'
import { requireAdmin } from '@/features/auth/server'

export const metadata: Metadata = { title: 'Kelola Bootcamp & Pelatihan — Langkah Karier', robots: { index: false, follow: false } }

export default async function TrainingAdminPage() {
  await requireAdmin()
  const rows = await db.select().from(trainingPrograms).orderBy(desc(trainingPrograms.updatedAt)).limit(300)
  const programs: AdminTrainingProgram[] = rows.map((row) => ({
    id: row.id,
    slug: row.slug,
    title: row.title,
    providerName: row.providerName,
    category: row.category as AdminTrainingProgram['category'],
    deliveryMode: row.deliveryMode as AdminTrainingProgram['deliveryMode'],
    city: row.city,
    locationText: row.locationText,
    level: row.level as AdminTrainingProgram['level'],
    durationText: row.durationText,
    feeType: row.feeType as AdminTrainingProgram['feeType'],
    priceAmount: row.priceAmount,
    certificateAvailable: row.certificateAvailable,
    topics: row.topics,
    description: row.description,
    registrationUrl: row.registrationUrl,
    startAt: row.startAt?.toISOString() ?? null,
    registrationDeadline: row.registrationDeadline.toISOString(),
    status: row.status as AdminTrainingProgram['status'],
    imageAlt: row.imageAlt,
    hasImage: Boolean(row.imagePath),
  }))
  return <div className="mx-auto max-w-[1440px] space-y-6"><CareerBanner kind="admin" title="Bootcamp & Pelatihan" description="Tambahkan program secara manual, atur program online, offline, atau hybrid, lalu terbitkan ke katalog publik." /><TrainingAdminPanel initialPrograms={programs} /></div>
}
