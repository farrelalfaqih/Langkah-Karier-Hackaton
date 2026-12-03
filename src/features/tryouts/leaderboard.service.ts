import { and, eq, sql } from 'drizzle-orm'

import type { db as dbType } from '@/db'
import { users } from '@/db/schema/auth'
import { tryoutExams, type SkdPackageType, type SkdTopicSlug } from '@/db/schema/tryouts'
import { getTryoutTotalDuration, parseStoredTryoutExam } from './schema'
import {
  getSimulationFinalAt,
  getSimulationPhase,
  isSimulationFinalized,
  type SimulationPhase,
} from './simulation'
import { resolveSkdPackageType } from './skd-validation'

export type LeaderboardDbClient = typeof dbType

export type LeaderboardServiceOptions = {
  now?: Date
  client?: LeaderboardDbClient
}

async function resolveDb(client?: LeaderboardDbClient): Promise<LeaderboardDbClient> {
  if (client) return client
  const mod = await import('@/db')
  return mod.db
}

export type LeaderboardEntry = {
  rank: number
  userId: string
  displayName: string
  isCurrentUser: boolean
  score: number | null
  points: number | null
  maxPoints: number | null
  twkPoints: number | null
  tiuPoints: number | null
  tkpPoints: number | null
  passed: boolean | null
  durationSeconds: number
  completedAt: string
}

export type TryoutLeaderboardData = {
  exam: {
    id: string
    slug: string
    title: string
    category: string
    isSkd: boolean
    skdPackageType: SkdPackageType | null
    skdTopics: SkdTopicSlug[]
    durationMinutes: number
    simulationOpensAt: string | null
    simulationClosesAt: string | null
  }
  phase: SimulationPhase
  statusLabel: 'Sementara' | 'Final'
  finalAt: string | null
  totalParticipants: number
  topEntries: LeaderboardEntry[]
  currentUserEntry: LeaderboardEntry | null
  currentUserPercentile: number | null
  currentUserVisible: boolean
  currentUserAlias: string | null
}

type RawLeaderboardRow = {
  rank: number | string
  total_participants: number | string
  user_id: string
  leaderboard_visible: boolean
  leaderboard_alias: string | null
  score: number | string | null
  points: number | string | null
  max_points: number | string | null
  twk_points: number | string | null
  tiu_points: number | string | null
  tkp_points: number | string | null
  passed: boolean | null
  duration_seconds: number | string
  completed_at: Date | string
}

function toIntOrNull(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined) return null
  const num = Number(value)
  return Number.isFinite(num) ? Math.round(num) : null
}

export async function getTryoutLeaderboard(
  slug: string,
  currentUserId: string,
  options?: LeaderboardServiceOptions,
): Promise<TryoutLeaderboardData | null> {
  const activeDb = await resolveDb(options?.client)
  const now = options?.now ?? new Date()

  const [exam] = await activeDb
    .select()
    .from(tryoutExams)
    .where(and(eq(tryoutExams.slug, slug), eq(tryoutExams.status, 'published')))
    .limit(1)

  if (!exam || exam.mode !== 'simulation') {
    return null
  }

  const parsedExam = parseStoredTryoutExam({
    title: exam.title,
    slug: exam.slug,
    description: exam.description,
    category: exam.category,
    instructions: exam.instructions,
    accessType: exam.accessType,
    creditPrice: exam.creditPrice,
    discountCreditPrice: exam.discountCreditPrice,
    discountStartsAt: exam.discountStartsAt?.toISOString() ?? null,
    discountEndsAt: exam.discountEndsAt?.toISOString() ?? null,
    mode: exam.mode,
    simulationOpensAt: exam.simulationOpensAt?.toISOString() ?? null,
    simulationClosesAt: exam.simulationClosesAt?.toISOString() ?? null,
    durationMinutes: exam.durationMinutes,
    passingScore: exam.passingScore,
    scoringConfig: exam.scoringConfig,
    attemptLimit: exam.attemptLimit,
    shuffleQuestions: exam.shuffleQuestions,
    status: exam.status,
    content: exam.content,
  })

  const durationMinutes = parsedExam.success
    ? getTryoutTotalDuration(parsedExam.data.content)
    : exam.durationMinutes

  const [currentUser] = await activeDb
    .select({
      leaderboardVisible: users.leaderboardVisible,
      leaderboardAlias: users.leaderboardAlias,
    })
    .from(users)
    .where(eq(users.id, currentUserId))
    .limit(1)

  const isSkd = exam.scoringConfig?.profile === 'skd_cpns'
  const resolvedSkd = isSkd
    ? resolveSkdPackageType(exam.scoringConfig, parsedExam.success ? parsedExam.data.content : exam.content)
    : null
  const skdPackageType: SkdPackageType | null = resolvedSkd?.packageType ?? null
  const skdTopics: SkdTopicSlug[] = resolvedSkd?.topics ?? []
  const tieBreakParts = [sql`total_sort_score DESC`]
  if (skdTopics.includes('tkp')) tieBreakParts.push(sql`tkp_points DESC`)
  if (skdTopics.includes('tiu')) tieBreakParts.push(sql`tiu_points DESC`)
  if (skdTopics.includes('twk')) tieBreakParts.push(sql`twk_points DESC`)
  tieBreakParts.push(sql`duration_epoch ASC`, sql`completed_at ASC`, sql`attempt_id ASC`)
  const orderByClause = isSkd
    ? sql.join(tieBreakParts, sql`, `)
    : sql`total_sort_score DESC, duration_epoch ASC, completed_at ASC, attempt_id ASC`

  const res = await activeDb.execute(sql`
    WITH ranked AS (
      SELECT
        ta.id AS attempt_id,
        ta.user_id,
        u.leaderboard_visible,
        u.leaderboard_alias,
        ta.completed_at,
        ROUND((ta.result->>'score')::numeric)::int AS score,
        ROUND((ta.result->>'points')::numeric)::int AS points,
        ROUND((ta.result->>'maxPoints')::numeric)::int AS max_points,
        CASE
          WHEN ta.result->>'passed' IS NULL THEN NULL
          ELSE (ta.result->>'passed')::boolean
        END AS passed,
        COALESCE((ta.result->>'points')::numeric, (ta.result->>'score')::numeric, 0) AS total_sort_score,
        COALESCE((
          SELECT (elem->>'points')::numeric
          FROM jsonb_array_elements(COALESCE(ta.result->'topics', '[]'::jsonb)) elem
          WHERE elem->>'topicSlug' = 'tkp'
          LIMIT 1
        ), 0) AS tkp_points,
        COALESCE((
          SELECT (elem->>'points')::numeric
          FROM jsonb_array_elements(COALESCE(ta.result->'topics', '[]'::jsonb)) elem
          WHERE elem->>'topicSlug' = 'tiu'
          LIMIT 1
        ), 0) AS tiu_points,
        COALESCE((
          SELECT (elem->>'points')::numeric
          FROM jsonb_array_elements(COALESCE(ta.result->'topics', '[]'::jsonb)) elem
          WHERE elem->>'topicSlug' = 'twk'
          LIMIT 1
        ), 0) AS twk_points,
        GREATEST(0, EXTRACT(EPOCH FROM (ta.completed_at - ta.started_at))) AS duration_epoch
      FROM tryout_attempts ta
      INNER JOIN users u ON u.id = ta.user_id
      WHERE ta.exam_id = ${exam.id}::uuid
        AND ta.is_ranked = true
        AND ta.status = 'completed'
        AND ta.completed_at IS NOT NULL
        AND ta.result IS NOT NULL
        AND u.deleted_at IS NULL
    ),
    numbered AS (
      SELECT
        *,
        ROW_NUMBER() OVER (ORDER BY ${orderByClause})::int AS rank,
        COUNT(*) OVER ()::int AS total_participants
      FROM ranked
    )
    SELECT
      rank,
      total_participants,
      user_id,
      leaderboard_visible,
      leaderboard_alias,
      score,
      points,
      max_points,
      ROUND(twk_points)::int AS twk_points,
      ROUND(tiu_points)::int AS tiu_points,
      ROUND(tkp_points)::int AS tkp_points,
      passed,
      ROUND(duration_epoch)::int AS duration_seconds,
      completed_at
    FROM numbered
    WHERE rank <= 10 OR user_id = ${currentUserId}::uuid
    ORDER BY rank ASC
  `)

  const rawRows = (
    Array.isArray(res)
      ? res
      : ((res as { rows?: unknown[] } | null)?.rows ?? [])
  ) as RawLeaderboardRow[]

  const totalParticipants = rawRows.length > 0 ? Number(rawRows[0]!.total_participants ?? 0) : 0

  const entries: LeaderboardEntry[] = rawRows.map((row) => {
    const visible = Boolean(row.leaderboard_visible)
    const trimmedAlias = typeof row.leaderboard_alias === 'string' ? row.leaderboard_alias.trim() : ''
    const displayName = visible ? (trimmedAlias || 'Peserta') : 'Peserta anonim'
    const completedAtDate = row.completed_at instanceof Date
      ? row.completed_at
      : new Date(String(row.completed_at))

    return {
      rank: Number(row.rank),
      userId: row.user_id,
      displayName,
      isCurrentUser: row.user_id === currentUserId,
      score: toIntOrNull(row.score),
      points: toIntOrNull(row.points),
      maxPoints: toIntOrNull(row.max_points),
      twkPoints: isSkd && skdTopics.includes('twk') ? toIntOrNull(row.twk_points) : null,
      tiuPoints: isSkd && skdTopics.includes('tiu') ? toIntOrNull(row.tiu_points) : null,
      tkpPoints: isSkd && skdTopics.includes('tkp') ? toIntOrNull(row.tkp_points) : null,
      passed: typeof row.passed === 'boolean' ? row.passed : null,
      durationSeconds: Math.max(0, Number(row.duration_seconds ?? 0)),
      completedAt: Number.isNaN(completedAtDate.getTime())
        ? new Date(0).toISOString()
        : completedAtDate.toISOString(),
    }
  })

  const topEntries = entries.filter((entry) => entry.rank <= 10)
  const currentUserEntry = entries.find((entry) => entry.isCurrentUser) ?? null
  const currentUserPercentile = currentUserEntry && totalParticipants >= 10
    ? Math.max(0, Math.round(((totalParticipants - currentUserEntry.rank) / totalParticipants) * 100))
    : null

  const scheduleSource = {
    mode: exam.mode,
    simulationOpensAt: exam.simulationOpensAt,
    simulationClosesAt: exam.simulationClosesAt,
  }
  const phase = getSimulationPhase(scheduleSource, now)
  const finalized = isSimulationFinalized({ ...scheduleSource, durationMinutes }, now)
  const finalAt = getSimulationFinalAt({ ...scheduleSource, durationMinutes })

  return {
    exam: {
      id: exam.id,
      slug: exam.slug,
      title: exam.title,
      category: parsedExam.success ? parsedExam.data.category : exam.category,
      isSkd,
      skdPackageType,
      skdTopics,
      durationMinutes,
      simulationOpensAt: exam.simulationOpensAt?.toISOString() ?? null,
      simulationClosesAt: exam.simulationClosesAt?.toISOString() ?? null,
    },
    phase,
    statusLabel: finalized ? 'Final' : 'Sementara',
    finalAt: finalAt?.toISOString() ?? null,
    totalParticipants,
    topEntries,
    currentUserEntry,
    currentUserPercentile,
    currentUserVisible: Boolean(currentUser?.leaderboardVisible),
    currentUserAlias: currentUser?.leaderboardAlias?.trim() || null,
  }
}
