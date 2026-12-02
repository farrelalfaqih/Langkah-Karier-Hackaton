import { and, desc, eq, gt, inArray, isNull, lt, gte } from 'drizzle-orm'

import { db } from '@/db'
import { analyses } from '@/db/schema/analyses'
import { tryoutExams } from '@/db/schema/tryouts'
import { paymentOrders, products } from '@/db/schema/wallet'
import { getResumeAiPassSummary } from '@/features/resume-builder/services/resume-ai-pass.service'

import { ANNOUNCEMENTS } from '../lib/announcements'
import {
  NOTIFICATION_LIMIT,
  PENDING_ORDER_DAYS,
  RECENT_ANALYSIS_DAYS,
  SIMULATION_LOOKAHEAD_DAYS,
  buildNotifications,
  type NotificationSources,
} from '../lib/notifications.logic'
import type { NotificationItem } from '../types'

const DAY_MS = 86_400_000

/**
 * Notifikasi turunan: dihitung dari data yang sudah ada, tanpa tabel notifikasi.
 * Tiap sumber gagal dengan tenang (daftar kosong) supaya satu query yang bermasalah
 * tidak membuat lonceng ikut error.
 */
export async function getUserNotifications(userId: string, now: Date = new Date()): Promise<NotificationItem[]> {
  const since = (days: number) => new Date(now.getTime() - days * DAY_MS)

  const [recentAnalyses, aiPass, pendingOrders, simulations] = await Promise.all([
    db
      .select({
        id: analyses.id,
        status: analyses.status,
        targetRole: analyses.targetRole,
        cvFilename: analyses.cvFilename,
        completedAt: analyses.completedAt,
        updatedAt: analyses.updatedAt,
      })
      .from(analyses)
      .where(and(
        eq(analyses.userId, userId),
        isNull(analyses.deletedAt),
        inArray(analyses.status, ['completed', 'failed']),
        gte(analyses.updatedAt, since(RECENT_ANALYSIS_DAYS)),
      ))
      .orderBy(desc(analyses.updatedAt))
      .limit(NOTIFICATION_LIMIT)
      .catch(() => []),
    getResumeAiPassSummary(userId).catch(() => null),
    db
      .select({
        orderId: paymentOrders.orderId,
        productName: products.name,
        createdAt: paymentOrders.createdAt,
        expiresAt: paymentOrders.expiresAt,
      })
      .from(paymentOrders)
      .innerJoin(products, eq(products.id, paymentOrders.productId))
      .where(and(
        eq(paymentOrders.userId, userId),
        eq(paymentOrders.status, 'pending'),
        gte(paymentOrders.createdAt, since(PENDING_ORDER_DAYS)),
      ))
      .orderBy(desc(paymentOrders.createdAt))
      .limit(3)
      .catch(() => []),
    db
      .select({
        slug: tryoutExams.slug,
        title: tryoutExams.title,
        opensAt: tryoutExams.simulationOpensAt,
        closesAt: tryoutExams.simulationClosesAt,
      })
      .from(tryoutExams)
      .where(and(
        eq(tryoutExams.status, 'published'),
        eq(tryoutExams.mode, 'simulation'),
        gt(tryoutExams.simulationClosesAt, now),
        lt(tryoutExams.simulationOpensAt, new Date(now.getTime() + SIMULATION_LOOKAHEAD_DAYS * DAY_MS)),
      ))
      .limit(2)
      .catch(() => []),
  ])

  const sources: NotificationSources = {
    analyses: recentAnalyses,
    goValidUntil: aiPass?.hasPackage && aiPass.validUntil ? new Date(aiPass.validUntil) : null,
    pendingOrders,
    simulations: simulations.flatMap((exam) => (exam.opensAt && exam.closesAt
      ? [{ slug: exam.slug, title: exam.title, opensAt: exam.opensAt, closesAt: exam.closesAt }]
      : [])),
    announcements: ANNOUNCEMENTS,
  }

  return buildNotifications(sources, now)
}
