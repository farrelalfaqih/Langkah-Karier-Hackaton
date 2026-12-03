import 'server-only'

import { and, asc, count, desc, eq, gte, ilike, or, type SQL } from 'drizzle-orm'

import { db } from '@/db'
import { trainingPrograms } from '@/db/schema/training'

export type PublicTrainingProgram = {
  id: string
  slug: string
  title: string
  providerName: string
  category: string
  deliveryMode: string
  city: string | null
  locationText: string | null
  level: string
  durationText: string
  feeType: string
  priceAmount: number | null
  certificateAvailable: boolean
  topics: string[]
  description: string
  registrationUrl: string
  startAt: string | null
  registrationDeadline: string
  updatedAt: string
  imageUrl: string | null
  imageAlt: string | null
}

function toPublicProgram(row: typeof trainingPrograms.$inferSelect): PublicTrainingProgram {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    providerName: row.providerName,
    category: row.category,
    deliveryMode: row.deliveryMode,
    city: row.city,
    locationText: row.locationText,
    level: row.level,
    durationText: row.durationText,
    feeType: row.feeType,
    priceAmount: row.priceAmount,
    certificateAvailable: row.certificateAvailable,
    topics: row.topics,
    description: row.description,
    registrationUrl: row.registrationUrl,
    startAt: row.startAt?.toISOString() ?? null,
    registrationDeadline: row.registrationDeadline.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    imageUrl: row.imagePath ? `/api/training/images/${row.id}` : null,
    imageAlt: row.imageAlt,
  }
}

export async function listPublishedTrainingPrograms(input: {
  q?: string
  category?: string
  deliveryMode?: string
  sort?: 'newest' | 'deadline' | 'title'
  page?: number
  limit?: number
  now?: Date
} = {}) {
  const now = input.now ?? new Date()
  const page = Math.max(1, input.page ?? 1)
  const limit = Math.min(50, Math.max(1, input.limit ?? 18))
  const filters: SQL[] = [
    eq(trainingPrograms.status, 'published'),
    gte(trainingPrograms.registrationDeadline, now),
  ]
  if (input.q) {
    const query = `%${input.q}%`
    const search = or(
      ilike(trainingPrograms.title, query),
      ilike(trainingPrograms.providerName, query),
      ilike(trainingPrograms.locationText, query),
    )
    if (search) filters.push(search)
  }
  if (input.category) filters.push(eq(trainingPrograms.category, input.category))
  if (input.deliveryMode) filters.push(eq(trainingPrograms.deliveryMode, input.deliveryMode))
  const where = and(...filters)
  const ordering = input.sort === 'title'
    ? [asc(trainingPrograms.title)]
    : input.sort === 'deadline'
      ? [asc(trainingPrograms.registrationDeadline)]
      : [desc(trainingPrograms.publishedAt), desc(trainingPrograms.createdAt)]

  const [[summary], rows] = await Promise.all([
    db.select({ total: count() }).from(trainingPrograms).where(where),
    db.select().from(trainingPrograms).where(where).orderBy(...ordering).limit(limit).offset((page - 1) * limit),
  ])
  return { items: rows.map(toPublicProgram), total: Number(summary?.total ?? 0), page, limit }
}

export async function getPublishedTrainingProgram(slug: string, now = new Date()) {
  const [row] = await db.select().from(trainingPrograms).where(and(
    eq(trainingPrograms.slug, slug),
    eq(trainingPrograms.status, 'published'),
    gte(trainingPrograms.registrationDeadline, now),
  )).limit(1)
  return row ? toPublicProgram(row) : null
}

export async function listTrainingProgramsForSitemap(now = new Date()) {
  const rows = await db.select({ slug: trainingPrograms.slug, updatedAt: trainingPrograms.updatedAt })
    .from(trainingPrograms).where(and(
      eq(trainingPrograms.status, 'published'),
      gte(trainingPrograms.registrationDeadline, now),
    ))
  return rows.map((row) => ({ slug: row.slug, updatedAt: row.updatedAt.toISOString() }))
}
