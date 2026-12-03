import Image from 'next/image'
import Link from 'next/link'
import {
  and,
  count,
  desc,
  eq,
  gte,
  ilike,
  inArray,
  isNotNull,
  isNull,
  notInArray,
  or,
  sql,
  type SQL,
} from 'drizzle-orm'
import {
  ArrowRightIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  LogInIcon,
  MoreVerticalIcon,
  UserCheckIcon,
} from 'lucide-react'
// Ikon bertema: ikon terang di tema biasa, ikon Halloween di tema Halloween (lihat theme-icons.ts).
import { BotIcon, Clock3Icon } from '@/components/ui/theme-icons'
import { ActivityIcon, AlertTriangleIcon, CalendarDaysIcon, CheckCircle2Icon, CoinsIcon, CreditCardIcon, DatabaseIcon, GiftIcon, FileTextIcon, MailIcon, SearchIcon, ShieldCheckIcon, UserRoundIcon, UsersIcon } from '@/components/ui/illustrated-icons'

import { db } from '@/db'
import { analyses } from '@/db/schema/analyses'
import { sessions, users } from '@/db/schema/auth'
import {
  analysisCreditGrants,
  analysisCreditUsages,
  campaignRewardClaims,
  paymentOrders,
  products,
} from '@/db/schema/wallet'
import { AdminAutoRefresh } from '@/features/admin/components/AdminAutoRefresh'
import { AdminUserActions } from '@/features/admin/components/AdminUserActions'
import { requireAdmin } from '@/features/auth/server'

const TIME_ZONE = 'Asia/Jakarta'
const PAGE_SIZE = 10

type AdminSearchParams = Promise<
  Record<string, string | string[] | undefined>
>

type UserStatus = 'active' | 'inactive' | 'waiting' | 'deleted'
type ActivityType = 'analysis' | 'payment' | 'credit' | 'signin' | 'account'
type ActivityFilter = 'all' | ActivityType
type ActivityStatus = 'success' | 'processing' | 'failed' | 'new'

function readParam(
  value: string | string[] | undefined,
  fallback = '',
) {
  return typeof value === 'string' ? value : fallback
}

function formatDate(value: Date | string | null | undefined) {
  if (!value) return '—'

  return new Date(value).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: TIME_ZONE,
  })
}

function formatDateTime(value: Date) {
  return value.toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: TIME_ZONE,
  })
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(value)
}

function dateKey(value: Date | string) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(value))
}

function dayLabel(value: Date) {
  return value.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    timeZone: TIME_ZONE,
  })
}

function startOfDayInTimeZone(value: Date) {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
  const parts = Object.fromEntries(
    formatter
      .formatToParts(value)
      .filter((part) => part.type !== 'literal')
      .map((part) => [part.type, part.value]),
  )

  return new Date(`${parts.year}-${parts.month}-${parts.day}T00:00:00+07:00`)
}

function formatRelativeTime(value: Date | string) {
  const elapsed = Date.now() - new Date(value).getTime()
  const minutes = Math.max(0, Math.floor(elapsed / 60_000))

  if (minutes < 1) return 'Baru saja'
  if (minutes < 60) return `${minutes} menit lalu`

  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} jam lalu`

  const days = Math.floor(hours / 24)
  return `${days} hari lalu`
}

function getInitials(name: string | null, email: string) {
  const source = name?.trim() || email.split('@')[0]

  return source
    .split(/[\s._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase()
}

function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  )
}

function buildAdminUrl(
  current: {
    q: string
    status: string
    role: string
    verification: string
    activity: ActivityFilter
    page: number
    user?: string
  },
  overrides: Partial<{
    q: string
    status: string
    role: string
    verification: string
    activity: ActivityFilter
    page: number
    user: string
  }>,
) {
  const values = { ...current, ...overrides }
  const params = new URLSearchParams()

  if (values.q) params.set('q', values.q)
  if (values.status !== 'all') params.set('status', values.status)
  if (values.role !== 'all') params.set('role', values.role)
  if (values.verification !== 'all') {
    params.set('verification', values.verification)
  }
  if (values.activity !== 'all') params.set('activity', values.activity)
  if (values.page > 1) params.set('page', String(values.page))
  if (values.user) params.set('user', values.user)

  const query = params.toString()
  return query ? `/dashboard/admin?${query}` : '/dashboard/admin'
}

function getUserStatus(user: {
  emailVerifiedAt: Date | null
  deletedAt: Date | null
  isActive: boolean
}): UserStatus {
  if (user.deletedAt) return 'deleted'
  if (!user.emailVerifiedAt) return 'waiting'
  return user.isActive ? 'active' : 'inactive'
}

function userStatusMeta(status: UserStatus) {
  if (status === 'deleted') {
    return { label: 'Dihapus', className: 'bg-neutral-100 text-neutral-600' }
  }

  if (status === 'active') {
    return { label: 'Aktif', className: 'bg-emerald-50 text-emerald-700' }
  }

  if (status === 'waiting') {
    return { label: 'Menunggu', className: 'bg-amber-50 text-amber-700' }
  }

  return { label: 'Tidak Aktif', className: 'bg-red-50 text-red-700' }
}

function activityStatusMeta(status: ActivityStatus) {
  const values = {
    success: { label: 'Berhasil', className: 'bg-emerald-50 text-emerald-700' },
    processing: { label: 'Diproses', className: 'bg-blue-50 text-blue-700' },
    failed: { label: 'Gagal', className: 'bg-red-50 text-red-700' },
    new: { label: 'Baru', className: 'bg-violet-50 text-violet-700' },
  }

  return values[status]
}

function ActivityGlyph({ type }: { type: ActivityType }) {
  if (type === 'payment') {
    return <CreditCardIcon className="h-4 w-4" />
  }
  if (type === 'credit') {
    return <CoinsIcon className="h-4 w-4" />
  }
  if (type === 'signin') {
    return <LogInIcon className="h-4 w-4" />
  }
  if (type === 'account') {
    return <UserRoundIcon className="h-4 w-4" />
  }
  return <FileTextIcon className="h-4 w-4" />
}

function MetricCard({
  label,
  value,
  helper,
  accent,
  icon: Icon,
}: {
  label: string
  value: number | string
  helper: string
  accent: string
  icon: React.ComponentType<{ className?: string }>
}) {
  return (
    <article className="rounded-2xl border border-[color:var(--hx-d9e5f4)] bg-white p-4 shadow-[0_10px_30px_rgba(31,74,125,0.04)]">
      <div className="flex items-start gap-3">
        <span className={`icon-tile flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${accent}`}>
          <Icon className="icon-art h-5 w-5" />
        </span>
        <div className="min-w-0">
          <p className="text-[11px] font-medium leading-4 text-[color:var(--hx-536785)]">{label}</p>
          <p className="mt-1 break-words text-xl font-extrabold leading-tight tracking-tight text-[color:var(--hx-091b4a)]">
            {typeof value === 'number' ? value.toLocaleString('id-ID') : value}
          </p>
          <p className="mt-1 text-[11px] leading-4 text-[color:var(--hx-7b8aa3)]">{helper}</p>
        </div>
      </div>
    </article>
  )
}

function LineChart({ values }: { values: Array<{ label: string; value: number }> }) {
  const max = Math.max(1, ...values.map((item) => item.value))
  const points = values
    .map((item, index) => {
      const x = values.length === 1 ? 50 : (index / (values.length - 1)) * 100
      const y = 42 - (item.value / max) * 34
      return `${x},${y}`
    })
    .join(' ')

  return (
    <div className="mt-4">
      <svg viewBox="0 0 100 48" className="h-24 w-full overflow-visible" role="img" aria-label="Grafik analisis tujuh hari terakhir">
        <defs>
          <linearGradient id="admin-analysis-area" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#2f6fed" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#2f6fed" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[8, 25, 42].map((y) => <line key={y} x1="0" x2="100" y1={y} y2={y} className="stroke-line" strokeWidth="0.6" />)}
        <polygon points={`0,42 ${points} 100,42`} fill="url(#admin-analysis-area)" />
        <polyline points={points} fill="none" stroke="#2f6fed" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        {values.map((item, index) => {
          const x = values.length === 1 ? 50 : (index / (values.length - 1)) * 100
          const y = 42 - (item.value / max) * 34
          return <circle key={`${item.label}-${index}`} cx={x} cy={y} r="1.9" className="fill-surface" stroke="#2f6fed" strokeWidth="1.5" />
        })}
      </svg>
      <div className="grid grid-cols-7 gap-1 text-center text-[9px] text-[color:var(--hx-8491a8)]">
        {values.map((item) => <span key={item.label}>{item.label}</span>)}
      </div>
    </div>
  )
}

function BarChart({ values }: { values: Array<{ label: string; value: number }> }) {
  const max = Math.max(1, ...values.map((item) => item.value))

  return (
    <div className="mt-4 grid h-[116px] grid-cols-7 items-end gap-2 border-b border-[color:var(--hx-e6eef9)] pb-1">
      {values.map((item) => (
        <div key={item.label} className="flex h-full min-w-0 flex-col items-center justify-end gap-1">
          <div className="group relative flex h-[88px] w-full items-end justify-center">
            <span className="absolute -top-1 hidden rounded-md bg-[color:var(--hx-10234d)] px-1.5 py-1 text-[8px] text-white group-hover:block">
              {formatCurrency(item.value)}
            </span>
            <span
              className="block w-full max-w-6 rounded-t-md bg-gradient-to-t from-brand-600 to-blue-400"
              style={{ height: `${item.value === 0 ? 3 : Math.max(10, (item.value / max) * 88)}px` }}
            />
          </div>
          <span className="truncate text-[9px] text-[color:var(--hx-8491a8)]">{item.label}</span>
        </div>
      ))}
    </div>
  )
}

function Panel({
  children,
  className = '',
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <section className={`rounded-2xl border border-[color:var(--hx-d9e5f4)] bg-white shadow-[0_12px_32px_rgba(31,74,125,0.04)] ${className}`}>
      {children}
    </section>
  )
}

export default async function AdminOverviewPage({
  searchParams,
}: {
  searchParams: AdminSearchParams
}) {
  const admin = await requireAdmin()

  const params = await searchParams
  const query = readParam(params.q).trim().slice(0, 120)
  const status = ['all', 'active', 'inactive', 'waiting', 'deleted'].includes(
    readParam(params.status, 'all'),
  )
    ? readParam(params.status, 'all')
    : 'all'
  const role = ['all', 'user', 'admin'].includes(readParam(params.role, 'all'))
    ? readParam(params.role, 'all')
    : 'all'
  const verification = ['all', 'verified', 'unverified'].includes(
    readParam(params.verification, 'all'),
  )
    ? readParam(params.verification, 'all')
    : 'all'
  const requestedActivity = readParam(params.activity, 'all')
  const activity: ActivityFilter = ['all', 'analysis', 'payment', 'credit', 'signin', 'account'].includes(requestedActivity)
    ? requestedActivity as ActivityFilter
    : 'all'
  const requestedPage = Math.max(1, Number.parseInt(readParam(params.page, '1'), 10) || 1)
  const selectedParam = readParam(params.user)
  const now = new Date()
  const start30Days = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
  const start30DaysIso = start30Days.toISOString()
  const startToday = startOfDayInTimeZone(now)
  const start7Days = startOfDayInTimeZone(new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000))
  const startTodayIso = startToday.toISOString()
  const start7DaysIso = start7Days.toISOString()
  const adminEmails = (process.env.ADMIN_EMAILS ?? '')
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean)

  const active30DaysSql = sql<boolean>`(
    EXISTS (
      SELECT 1 FROM "sessions" session_activity
      WHERE session_activity."user_id" = "users"."id"
        AND session_activity."last_seen_at" >= ${start30DaysIso}::timestamptz
        AND session_activity."revoked_at" IS NULL
    )
    OR EXISTS (
      SELECT 1 FROM "analyses" analysis_activity
      WHERE analysis_activity."user_id" = "users"."id"
        AND analysis_activity."created_at" >= ${start30DaysIso}::timestamptz
    )
  )`

  const userSelection = {
    id: users.id,
    email: users.email,
    fullName: users.fullName,
    emailVerifiedAt: users.emailVerifiedAt,
    deletedAt: users.deletedAt,
    createdAt: users.createdAt,
    updatedAt: users.updatedAt,
    isActive: active30DaysSql,
    lastSeenAt: sql<Date | null>`(
      SELECT MAX(last_seen."last_seen_at")
      FROM "sessions" last_seen
      WHERE last_seen."user_id" = "users"."id"
    )`,
    analysisCount: sql<number>`(
      SELECT COUNT(*)::int FROM "analyses" user_analyses
      WHERE user_analyses."user_id" = "users"."id"
    )`.mapWith(Number),
    completedAnalysisCount: sql<number>`(
      SELECT COUNT(*)::int FROM "analyses" completed_analyses
      WHERE completed_analyses."user_id" = "users"."id"
        AND completed_analyses."status" = 'completed'
    )`.mapWith(Number),
    shareAnalysisCount: sql<number>`(
      SELECT COUNT(*)::int FROM "analyses" share_analyses
      WHERE share_analyses."user_id" = "users"."id"
        AND share_analyses."access_method" = 'share'
    )`.mapWith(Number),
    paymentCount: sql<number>`(
      SELECT COUNT(*)::int FROM "payment_orders" user_payments
      WHERE user_payments."user_id" = "users"."id"
    )`.mapWith(Number),
    creditBalance: sql<number>`(
      SELECT COALESCE(SUM(
        GREATEST(credit_grants."quantity" - credit_grants."reserved_quantity" - credit_grants."consumed_quantity", 0)
      ), 0)::int
      FROM "analysis_credit_grants" credit_grants
      WHERE credit_grants."user_id" = "users"."id"
        AND credit_grants."status" = 'active'
        AND (credit_grants."expires_at" IS NULL OR credit_grants."expires_at" > NOW())
    )`.mapWith(Number),
    totalTopUp: sql<number>`(
      SELECT COALESCE(SUM(COALESCE(user_topups."amount_paid", user_topups."expected_amount")), 0)::bigint
      FROM "payment_orders" user_topups
      INNER JOIN "products" topup_products ON topup_products."id" = user_topups."product_id"
      WHERE user_topups."user_id" = "users"."id"
        AND user_topups."status" IN ('paid', 'fulfilled')
        AND topup_products."kind" = 'analysis_credit_pack'
    )`.mapWith(Number),
  }

  const filters: SQL[] = []

  if (query) {
    const pattern = `%${query}%`
    const searchCondition = or(
      ilike(users.email, pattern),
      ilike(users.fullName, pattern),
      sql`"users"."id"::text ILIKE ${pattern}`,
    )
    if (searchCondition) filters.push(searchCondition)
  }

  if (status === 'active') {
    const condition = and(
      isNull(users.deletedAt),
      isNotNull(users.emailVerifiedAt),
      active30DaysSql,
    )
    if (condition) filters.push(condition)
  } else if (status === 'inactive') {
    const condition = and(
      isNull(users.deletedAt),
      isNotNull(users.emailVerifiedAt),
      sql`NOT ${active30DaysSql}`,
    )
    if (condition) filters.push(condition)
  } else if (status === 'waiting') {
    const condition = and(
      isNull(users.deletedAt),
      isNull(users.emailVerifiedAt),
    )
    if (condition) filters.push(condition)
  } else if (status === 'deleted') {
    filters.push(isNotNull(users.deletedAt))
  }

  if (role === 'admin') {
    filters.push(
      adminEmails.length > 0
        ? inArray(users.email, adminEmails)
        : sql`false`,
    )
  } else if (role === 'user' && adminEmails.length > 0) {
    filters.push(notInArray(users.email, adminEmails))
  }

  if (verification === 'verified') {
    filters.push(isNotNull(users.emailVerifiedAt))
  } else if (verification === 'unverified') {
    filters.push(isNull(users.emailVerifiedAt))
  }

  const whereUsers = and(...filters)

  const [
    totalUsersResult,
    newUsersResult,
    activeUsersResult,
    analysesTodayResult,
    pendingCampaignClaimsResult,
    failedAnalysesResult,
    filteredUsersResult,
    recentUsers,
    recentAnalyses,
    recentPayments,
    recentSessions,
    recentCreditGrants,
    creditsUsedTodayResult,
    topUpTodayResult,
    bonusTodayResult,
    completedAnalysesTodayResult,
    completedTopUpsTodayResult,
    verificationsTodayResult,
    sevenDayAnalyses,
    sevenDayPayments,
  ] = await Promise.all([
    db.select({ value: count() }).from(users).where(isNull(users.deletedAt)),
    db.select({ value: count() }).from(users).where(and(isNull(users.deletedAt), gte(users.createdAt, start30Days))),
    db.select({ value: count() }).from(users).where(and(isNull(users.deletedAt), active30DaysSql)),
    db.select({ value: count() }).from(analyses).where(gte(analyses.createdAt, startToday)),
    db.select({ value: count() }).from(campaignRewardClaims).where(eq(campaignRewardClaims.status, 'pending_review')),
    db.select({ value: count() }).from(analyses).where(eq(analyses.status, 'failed')),
    db.select({ value: count() }).from(users).where(whereUsers),
    db.select({ id: users.id, email: users.email, fullName: users.fullName, createdAt: users.createdAt }).from(users).orderBy(desc(users.createdAt)).limit(12),
    db.select({ id: analyses.id, userId: analyses.userId, email: users.email, fullName: users.fullName, targetRole: analyses.targetRole, status: analyses.status, createdAt: analyses.createdAt, updatedAt: analyses.updatedAt }).from(analyses).innerJoin(users, eq(users.id, analyses.userId)).orderBy(desc(analyses.updatedAt)).limit(12),
    db.select({ id: paymentOrders.id, userId: paymentOrders.userId, email: users.email, fullName: users.fullName, status: paymentOrders.status, createdAt: paymentOrders.createdAt, activityAt: sql<Date>`COALESCE(${paymentOrders.completedAt}, ${paymentOrders.updatedAt}, ${paymentOrders.createdAt})` }).from(paymentOrders).innerJoin(users, eq(users.id, paymentOrders.userId)).orderBy(desc(sql`COALESCE(${paymentOrders.completedAt}, ${paymentOrders.updatedAt}, ${paymentOrders.createdAt})`)).limit(12),
    db.select({ id: sessions.id, userId: sessions.userId, email: users.email, fullName: users.fullName, createdAt: sessions.createdAt }).from(sessions).innerJoin(users, eq(users.id, sessions.userId)).orderBy(desc(sessions.createdAt)).limit(12),
    db.select({ id: analysisCreditGrants.id, userId: analysisCreditGrants.userId, email: users.email, fullName: users.fullName, quantity: analysisCreditGrants.quantity, sourceType: analysisCreditGrants.sourceType, createdAt: analysisCreditGrants.createdAt }).from(analysisCreditGrants).innerJoin(users, eq(users.id, analysisCreditGrants.userId)).orderBy(desc(analysisCreditGrants.createdAt)).limit(12),
    db.select({ value: sql<number>`COALESCE(SUM(${analysisCreditUsages.quantity}), 0)::int`.mapWith(Number) }).from(analysisCreditUsages).where(and(eq(analysisCreditUsages.status, 'consumed'), gte(analysisCreditUsages.consumedAt, startToday))),
    db.select({ value: sql<number>`COALESCE(SUM(COALESCE(${paymentOrders.amountPaid}, ${paymentOrders.expectedAmount})), 0)::bigint`.mapWith(Number) }).from(paymentOrders).innerJoin(products, eq(products.id, paymentOrders.productId)).where(and(eq(products.kind, 'analysis_credit_pack'), inArray(paymentOrders.status, ['paid', 'fulfilled']), sql`COALESCE(${paymentOrders.completedAt}, ${paymentOrders.fulfilledAt}, ${paymentOrders.updatedAt}) >= ${startTodayIso}::timestamptz`)),
    db.select({ value: sql<number>`COALESCE(SUM(${campaignRewardClaims.rewardQuantity}), 0)::int`.mapWith(Number) }).from(campaignRewardClaims).where(and(eq(campaignRewardClaims.status, 'approved'), gte(campaignRewardClaims.reviewedAt, startToday))),
    db.select({ value: count() }).from(analyses).where(and(eq(analyses.status, 'completed'), gte(analyses.updatedAt, startToday))),
    db.select({ value: count() }).from(paymentOrders).innerJoin(products, eq(products.id, paymentOrders.productId)).where(and(eq(products.kind, 'analysis_credit_pack'), inArray(paymentOrders.status, ['paid', 'fulfilled']), sql`COALESCE(${paymentOrders.completedAt}, ${paymentOrders.fulfilledAt}, ${paymentOrders.updatedAt}) >= ${startTodayIso}::timestamptz`)),
    db.select({ value: count() }).from(campaignRewardClaims).where(and(inArray(campaignRewardClaims.status, ['approved', 'rejected']), gte(campaignRewardClaims.reviewedAt, startToday))),
    db.select({ createdAt: analyses.createdAt }).from(analyses).where(gte(analyses.createdAt, start7Days)),
    db.select({ amountPaid: paymentOrders.amountPaid, expectedAmount: paymentOrders.expectedAmount, activityAt: sql<Date>`COALESCE(${paymentOrders.completedAt}, ${paymentOrders.fulfilledAt}, ${paymentOrders.updatedAt})` }).from(paymentOrders).innerJoin(products, eq(products.id, paymentOrders.productId)).where(and(eq(products.kind, 'analysis_credit_pack'), inArray(paymentOrders.status, ['paid', 'fulfilled']), sql`COALESCE(${paymentOrders.completedAt}, ${paymentOrders.fulfilledAt}, ${paymentOrders.updatedAt}) >= ${start7DaysIso}::timestamptz`)),
  ])

  const totalUsers = Number(totalUsersResult[0]?.value ?? 0)
  const filteredUsers = Number(filteredUsersResult[0]?.value ?? 0)
  const totalPages = Math.max(1, Math.ceil(filteredUsers / PAGE_SIZE))
  const page = Math.min(requestedPage, totalPages)

  const userRows = await db
    .select(userSelection)
    .from(users)
    .where(whereUsers)
    .orderBy(desc(users.createdAt))
    .limit(PAGE_SIZE)
    .offset((page - 1) * PAGE_SIZE)

  const requestedUserId = isUuid(selectedParam) ? selectedParam : ''
  const selectedUserId = requestedUserId || userRows[0]?.id || ''
  const selectedUser = selectedUserId
    ? (
        await db
          .select(userSelection)
          .from(users)
          .where(eq(users.id, selectedUserId))
          .limit(1)
      )[0]
    : undefined
  const selectedLatestAnalysis = selectedUser
    ? (
        await db
          .select({ id: analyses.id, targetRole: analyses.targetRole })
          .from(analyses)
          .where(eq(analyses.userId, selectedUser.id))
          .orderBy(desc(analyses.createdAt))
          .limit(1)
      )[0]
    : undefined

  const pendingVerification = Number(pendingCampaignClaimsResult[0]?.value ?? 0)
  const needsAction =
    pendingVerification + Number(failedAnalysesResult[0]?.value ?? 0)
  const creditsUsedToday = Number(creditsUsedTodayResult[0]?.value ?? 0)
  const topUpToday = Number(topUpTodayResult[0]?.value ?? 0)
  const bonusToday = Number(bonusTodayResult[0]?.value ?? 0)
  const completedAnalysesToday = Number(completedAnalysesTodayResult[0]?.value ?? 0)
  const completedTopUpsToday = Number(completedTopUpsTodayResult[0]?.value ?? 0)
  const verificationsToday = Number(verificationsTodayResult[0]?.value ?? 0)
  const chartDays = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(start7Days.getTime() + index * 24 * 60 * 60 * 1000)
    return { key: dateKey(date), label: dayLabel(date) }
  })
  const analysisByDay = new Map<string, number>()
  const paymentByDay = new Map<string, number>()
  for (const item of sevenDayAnalyses) {
    const key = dateKey(item.createdAt)
    analysisByDay.set(key, (analysisByDay.get(key) ?? 0) + 1)
  }
  for (const item of sevenDayPayments) {
    const key = dateKey(item.activityAt)
    paymentByDay.set(
      key,
      (paymentByDay.get(key) ?? 0) + Number(item.amountPaid ?? item.expectedAmount ?? 0),
    )
  }
  const analysisChart = chartDays.map((day) => ({ ...day, value: analysisByDay.get(day.key) ?? 0 }))
  const topUpChart = chartDays.map((day) => ({ ...day, value: paymentByDay.get(day.key) ?? 0 }))
  const analysesLast7Days = analysisChart.reduce((total, item) => total + item.value, 0)
  const topUpLast7Days = topUpChart.reduce((total, item) => total + item.value, 0)

  const currentFilters = { q: query, status, role, verification, activity, page, user: selectedUserId }

  const activities = [
    ...recentAnalyses.map((item) => ({
      id: `analysis-${item.id}`,
      type: 'analysis' as const,
      title: `${item.fullName || item.email.split('@')[0]} menjalankan analisis CV`,
      detail: `${item.targetRole} · ${item.status === 'completed' ? 'analisis selesai' : item.status === 'failed' ? 'perlu ditinjau' : 'sedang diproses'}`,
      date: item.updatedAt,
      status: (item.status === 'completed'
        ? 'success'
        : item.status === 'failed'
          ? 'failed'
          : 'processing') as ActivityStatus,
      href: `/dashboard/admin/analisis/${item.id}`,
    })),
    ...recentPayments.map((item) => ({
      id: `payment-${item.id}`,
      type: 'payment' as const,
      title: `${item.fullName || item.email.split('@')[0]} membuat transaksi pembayaran`,
      detail:
        item.status === 'paid' || item.status === 'fulfilled'
          ? 'Pembayaran berhasil diproses otomatis'
          : ['expired', 'failed', 'refunded'].includes(item.status)
            ? `Transaksi ${item.status}`
            : 'Menunggu pembayaran pengguna',
      date: item.activityAt,
      status: (item.status === 'paid' || item.status === 'fulfilled'
        ? 'success'
        : ['expired', 'failed', 'refunded'].includes(item.status)
          ? 'failed'
          : 'processing') as ActivityStatus,
      href: '/dashboard/saldo',
    })),
    ...recentCreditGrants.map((item) => ({
      id: `credit-${item.id}`,
      type: 'credit' as const,
      title: `${item.fullName || item.email.split('@')[0]} menerima ${item.quantity} Kredit`,
      detail: item.sourceType === 'purchase_order'
        ? 'Kredit dari pembelian'
        : item.sourceType === 'package_order'
          ? 'Kredit dari paket Langkah Go'
          : item.sourceType === 'voucher'
            ? 'Kredit dari voucher'
            : item.sourceType === 'campaign_reward'
              ? 'Kredit dari bonus kampanye'
              : 'Pemberian Kredit',
      date: item.createdAt,
      status: 'success' as const,
      href: buildAdminUrl(currentFilters, { user: item.userId }),
    })),
    ...recentSessions.map((item) => ({
      id: `signin-${item.id}`,
      type: 'signin' as const,
      title: `${item.fullName || item.email.split('@')[0]} masuk ke akun`,
      detail: item.email,
      date: item.createdAt,
      status: 'success' as const,
      href: buildAdminUrl(currentFilters, { user: item.userId }),
    })),
    ...recentUsers.map((item) => ({
      id: `account-${item.id}`,
      type: 'account' as const,
      title: `${item.fullName || item.email.split('@')[0]} mendaftar akun`,
      detail: item.email,
      date: item.createdAt,
      status: 'success' as const,
      href: buildAdminUrl(
        currentFilters,
        { user: item.id },
      ),
    })),
  ]
    .filter((item) => activity === 'all' || item.type === activity)
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 10)

  const aiConfigured = Boolean(
    process.env.GROQ_API_KEY?.trim() ||
      process.env.INFERO_API_KEY?.trim() ||
      process.env.TIARINA_API_KEY?.trim() ||
      process.env.RADOXAI_API_KEY?.trim() ||
      process.env.SUMOPOD_API_KEY?.trim() ||
      process.env.OPENROUTER_API_KEY?.trim() ||
      process.env.CLOUDFLARE_API_TOKEN?.trim() ||
      process.env.OPENAI_API_KEY?.trim() ||
      process.env.GEMINI_API_KEY?.trim(),
  )
  const emailConfigured = Boolean(process.env.RESEND_API_KEY?.trim())
  const paymentConfigured = Boolean(
    process.env.DUITKU_MERCHANT_CODE?.trim() &&
      process.env.DUITKU_API_KEY?.trim(),
  )
  const paymentLive = paymentConfigured && process.env.DUITKU_SANDBOX === 'false'
  const systems = [
    { label: 'AI Analysis', ok: aiConfigured, icon: BotIcon },
    { label: 'Analisis CV', ok: true, icon: FileTextIcon },
    { label: 'Pusat Verifikasi', ok: true, icon: ShieldCheckIcon },
    { label: paymentLive ? 'Duitku Production' : paymentConfigured ? 'Duitku Sandbox' : 'Duitku belum siap', ok: paymentLive, icon: CreditCardIcon },
    { label: 'Layanan Email', ok: emailConfigured, icon: MailIcon },
    { label: 'Database', ok: true, icon: DatabaseIcon },
  ]
  const allSystemsReady = systems.every((item) => item.ok)
  const activityFilters: Array<{ value: ActivityFilter; label: string }> = [
    { value: 'all', label: 'Semua' },
    { value: 'signin', label: 'Sign-in' },
    { value: 'analysis', label: 'Analisis CV' },
    { value: 'credit', label: 'Kredit' },
    { value: 'payment', label: 'Transaksi' },
    { value: 'account', label: 'Pendaftaran' },
  ]

  return (
    <div className="mx-auto max-w-[1700px]">
      <AdminAutoRefresh intervalMs={15_000} />

      <section className="relative min-h-[150px] overflow-hidden rounded-2xl bg-gradient-to-r from-[color:var(--hx-f8fbff)] via-[color:var(--hx-f4f8ff)] to-[color:var(--hx-eaf3ff)] px-5 py-7 sm:px-7 lg:pr-[360px]">
        <div className="relative z-10">
          <h1 className="text-3xl font-extrabold tracking-tight text-[color:var(--hx-091b4a)] sm:text-4xl">
            Dashboard Admin
          </h1>
          <p className="mt-1.5 max-w-xl text-sm leading-6 text-[color:var(--hx-607293)]">
            Kelola pengguna, pantau aktivitas, dan pastikan semua layanan berjalan lancar.
          </p>
        </div>
        <p className="dashboard-handwriting absolute right-[330px] top-7 hidden max-w-[145px] -rotate-6 text-center text-lg leading-5 text-brand-700 xl:block">
          Bersama lebih banyak talenta mewujudkan mimpi
        </p>
        <span className="absolute right-[305px] top-[82px] hidden h-px w-12 rotate-12 bg-brand-500 xl:block" aria-hidden="true" />
        <Image
          src="/images/illustrations/career-admin-soft.webp"
          alt="Admin memantau analitik, keamanan, dan daftar pekerjaan"
          width={960}
          height={640}
          className="pointer-events-none absolute inset-y-0 right-2 hidden h-full w-[325px] select-none object-contain lg:block 2xl:w-[360px]"
          priority
          unoptimized
        />
      </section>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-8">
        <MetricCard label="Total Pengguna" value={totalUsers} helper={`+${Number(newUsersResult[0]?.value ?? 0).toLocaleString('id-ID')} dalam 30 hari`} accent="bg-blue-50 text-blue-600" icon={UsersIcon} />
        <MetricCard label="Pengguna Aktif" value={Number(activeUsersResult[0]?.value ?? 0)} helper="Login atau analisis dalam 30 hari" accent="bg-emerald-50 text-emerald-600" icon={UserCheckIcon} />
        <MetricCard label="Analisis Hari Ini" value={Number(analysesTodayResult[0]?.value ?? 0)} helper="Total analisis CV hari ini" accent="bg-violet-50 text-violet-600" icon={FileTextIcon} />
        <MetricCard label="Kredit Terpakai" value={creditsUsedToday} helper="Kredit yang dikonsumsi hari ini" accent="bg-orange-50 text-orange-600" icon={CoinsIcon} />
        <MetricCard label="Top Up Hari Ini" value={formatCurrency(topUpToday)} helper={`${completedTopUpsToday.toLocaleString('id-ID')} transaksi berhasil`} accent="bg-sky-50 text-sky-600" icon={CreditCardIcon} />
        <MetricCard label="Menunggu Verifikasi" value={pendingVerification} helper="Bukti kampanye menunggu" accent="bg-amber-50 text-amber-600" icon={ShieldCheckIcon} />
        <MetricCard label="Butuh Tindakan" value={needsAction} helper="Verifikasi dan analisis gagal" accent="bg-red-50 text-red-600" icon={AlertTriangleIcon} />
        <MetricCard label="Bonus Kampanye" value={bonusToday} helper="Kredit dibagikan hari ini" accent="bg-fuchsia-50 text-fuchsia-600" icon={GiftIcon} />
      </div>

      <div className="mt-5 grid gap-4 xl:grid-cols-[minmax(0,1.45fr)_minmax(260px,.75fr)_minmax(260px,.75fr)]">
        <Panel className="px-5 py-4 sm:px-6 sm:py-5">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div className="flex items-center gap-4">
              <span className={`flex h-12 w-12 items-center justify-center rounded-full ${allSystemsReady ? 'bg-emerald-100 text-emerald-600' : 'bg-amber-100 text-amber-600'}`}>
                {allSystemsReady ? <CheckCircle2Icon className="h-7 w-7" /> : <AlertTriangleIcon className="h-6 w-6" />}
              </span>
              <div>
                <p className="text-xs font-bold text-[color:var(--hx-536785)]">Ringkasan Sistem</p>
                <h2 className={`mt-1 text-base font-extrabold ${allSystemsReady ? 'text-emerald-700' : 'text-amber-700'}`}>{allSystemsReady ? 'Semua sistem berjalan normal' : 'Ada konfigurasi layanan yang perlu diperiksa'}</h2>
                <p className="mt-1 text-xs text-[color:var(--hx-607ca7)]">Status dihitung dari koneksi database dan konfigurasi layanan aplikasi.</p>
              </div>
            </div>
            <div className="flex items-center gap-3 text-[10px] text-[color:var(--hx-7b8aa3)]"><span>Diperbarui {formatDateTime(now)}</span><Link href="/dashboard/admin/pembayaran" className="inline-flex items-center gap-1.5 rounded-xl border border-[color:var(--hx-d9e5f4)] px-3 py-2 font-semibold text-brand-700 hover:bg-blue-50">Lihat Detail <ArrowRightIcon className="h-3.5 w-3.5" /></Link></div>
          </div>
          <div className="mt-4 grid border-t border-[color:var(--hx-e7edf6)] pt-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
            {systems.map((system, index) => (
              <div key={system.label} className={`flex items-center gap-2.5 px-2 py-2 ${index > 0 ? '2xl:border-l 2xl:border-[color:var(--hx-e7edf6)]' : ''}`}>
                <span className={`icon-tile flex h-8 w-8 items-center justify-center rounded-full ${system.ok ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'}`}><system.icon className="icon-art h-4 w-4" /></span>
                <div><p className="text-[11px] font-semibold text-[color:var(--hx-233657)]">{system.label}</p><p className={`mt-1 flex items-center gap-1.5 text-[9px] ${system.ok ? 'text-emerald-600' : 'text-amber-600'}`}><span className={`h-1.5 w-1.5 rounded-full ${system.ok ? 'bg-emerald-500' : 'bg-amber-500'}`} />{system.ok ? 'Normal' : 'Perlu konfigurasi'}</p></div>
              </div>
            ))}
          </div>
        </Panel>

        <Panel className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div><p className="text-xs font-bold text-[color:var(--hx-536785)]">Analisis 7 Hari Terakhir</p><p className="mt-1 text-2xl font-extrabold text-[color:var(--hx-091b4a)]">{analysesLast7Days.toLocaleString('id-ID')}</p></div>
            <span className="icon-tile flex h-9 w-9 items-center justify-center rounded-xl bg-violet-50 text-violet-600"><FileTextIcon className="icon-art h-4 w-4" /></span>
          </div>
          <LineChart values={analysisChart} />
        </Panel>

        <Panel className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div><p className="text-xs font-bold text-[color:var(--hx-536785)]">Top Up 7 Hari Terakhir</p><p className="mt-1 text-xl font-extrabold text-[color:var(--hx-091b4a)]">{formatCurrency(topUpLast7Days)}</p></div>
            <span className="icon-tile flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600"><CreditCardIcon className="icon-art h-4 w-4" /></span>
          </div>
          <BarChart values={topUpChart} />
        </Panel>
      </div>

      <Panel className="mt-4 px-5 py-4 sm:px-6">
        <div className="grid gap-4 md:grid-cols-[1.1fr_repeat(4,1fr)] md:items-center">
          <div className="flex items-center gap-3">
            <span className="icon-tile flex h-10 w-10 items-center justify-center rounded-full bg-red-50 text-red-500"><ActivityIcon className="icon-art h-5 w-5" /></span>
            <div><h2 className="text-sm font-extrabold text-[color:var(--hx-091b4a)]">Konversi Hari Ini</h2><p className="mt-1 text-[10px] text-[color:var(--hx-607ca7)]">Aktivitas penting pengguna sejak pukul 00.00 WIB.</p></div>
          </div>
          {[
            { label: 'Top Up Berhasil', value: completedTopUpsToday, icon: CreditCardIcon, color: 'text-emerald-600 bg-emerald-50' },
            { label: 'Analisis Selesai', value: completedAnalysesToday, icon: FileTextIcon, color: 'text-blue-600 bg-blue-50' },
            { label: 'Bonus Dibagikan', value: bonusToday, icon: GiftIcon, color: 'text-violet-600 bg-violet-50' },
            { label: 'Verifikasi Diproses', value: verificationsToday, icon: ShieldCheckIcon, color: 'text-amber-600 bg-amber-50' },
          ].map((item) => (
            <div key={item.label} className="flex items-center gap-3 border-t border-[color:var(--hx-e7edf6)] pt-3 md:border-l md:border-t-0 md:pl-4 md:pt-0">
              <span className={`icon-tile flex h-9 w-9 items-center justify-center rounded-full ${item.color}`}><item.icon className="icon-art h-4 w-4" /></span>
              <div><p className="text-[10px] font-semibold text-[color:var(--hx-607ca7)]">{item.label}</p><p className="mt-0.5 text-lg font-extrabold text-[color:var(--hx-091b4a)]">{item.value.toLocaleString('id-ID')}</p></div>
            </div>
          ))}
        </div>
      </Panel>

      <div className="mt-5">
        <Panel className="overflow-hidden">
          <div className="px-5 pb-4 pt-5 sm:px-6 sm:pt-6">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
              <div><h2 className="text-xl font-extrabold text-[color:var(--hx-091b4a)]">Daftar Pengguna</h2><p className="mt-1 text-xs text-[color:var(--hx-607ca7)]">Kelola, cari, dan pantau pengguna Langkah Karier.</p></div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-xl bg-blue-50 px-3 py-2 text-xs font-semibold text-brand-700">{filteredUsers.toLocaleString('id-ID')} pengguna ditemukan</span>
                <details className="group relative">
                  <summary className="flex cursor-pointer list-none items-center rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700">+&nbsp; Tambah Admin</summary>
                  <div className="absolute right-0 z-20 mt-2 w-72 rounded-xl border border-[color:var(--hx-d9e5f4)] bg-white p-3 text-[11px] leading-5 text-[color:var(--hx-607293)] shadow-xl">
                    Hak admin mengikuti daftar email pada konfigurasi <span className="font-semibold text-[color:var(--hx-233657)]">ADMIN_EMAILS</span>. Tambahkan email di konfigurasi server agar tetap sesuai dengan struktur database saat ini.
                  </div>
                </details>
              </div>
            </div>

            <form action="/dashboard/admin" className="mt-4 grid gap-2 md:grid-cols-[minmax(220px,1fr)_150px_140px_170px_auto]">
              <input type="hidden" name="activity" value={activity} />
              <label className="flex items-center gap-2 rounded-xl border border-[color:var(--hx-d9e5f4)] px-3 py-2.5"><SearchIcon className="h-4 w-4 text-[color:var(--hx-7890b2)]" /><input name="q" defaultValue={query} placeholder="Cari nama, email, atau ID..." className="min-w-0 flex-1 bg-transparent text-xs text-[color:var(--hx-233657)] outline-none placeholder:text-[color:var(--hx-9aa8bb)]" /></label>
              <select name="status" defaultValue={status} className="rounded-xl border border-[color:var(--hx-d9e5f4)] bg-white px-3 py-2.5 text-xs text-[color:var(--hx-40516f)] outline-none"><option value="all">Semua Status</option><option value="active">Aktif</option><option value="inactive">Tidak Aktif</option><option value="waiting">Menunggu</option><option value="deleted">Dihapus</option></select>
              <select name="role" defaultValue={role} className="rounded-xl border border-[color:var(--hx-d9e5f4)] bg-white px-3 py-2.5 text-xs text-[color:var(--hx-40516f)] outline-none"><option value="all">Semua Role</option><option value="user">User</option><option value="admin">Admin</option></select>
              <select name="verification" defaultValue={verification} className="rounded-xl border border-[color:var(--hx-d9e5f4)] bg-white px-3 py-2.5 text-xs text-[color:var(--hx-40516f)] outline-none"><option value="all">Semua Verifikasi</option><option value="verified">Terverifikasi</option><option value="unverified">Belum Verifikasi</option></select>
              <button type="submit" className="rounded-xl bg-brand-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-brand-700">Terapkan</button>
            </form>
          </div>

          {userRows.length === 0 ? (
            <div className="border-t border-[color:var(--hx-e7edf6)] px-6 py-16 text-center"><UsersIcon className="mx-auto h-9 w-9 text-[color:var(--hx-a9b8cc)]" /><p className="mt-3 text-sm font-semibold text-[color:var(--hx-40516f)]">Tidak ada pengguna yang cocok</p><p className="mt-1 text-xs text-[color:var(--hx-8491a8)]">Coba ubah kata kunci atau filter.</p></div>
          ) : (
            <div className="overflow-x-auto px-5 sm:px-6">
              <table className="w-full min-w-[900px] text-left text-xs">
                <thead className="border-y border-[color:var(--hx-e7edf6)] text-[10px] font-bold uppercase tracking-wider text-[color:var(--hx-7f8da5)]"><tr><th className="py-3 pr-3">Nama Pengguna</th><th className="px-3 py-3">Email</th><th className="px-3 py-3">Role</th><th className="px-3 py-3">Status</th><th className="px-3 py-3">Verifikasi</th><th className="px-3 py-3 text-center">Analisis</th><th className="px-3 py-3 text-center">Kredit</th><th className="px-3 py-3">Bergabung</th><th className="py-3 pl-3 text-center">Aksi</th></tr></thead>
                <tbody className="divide-y divide-[color:var(--hx-edf1f7)]">
                  {userRows.map((user, index) => {
                    const rowStatus = userStatusMeta(getUserStatus(user))
                    const isAdmin = adminEmails.includes(user.email.toLowerCase())
                    const selected = selectedUser?.id === user.id
                    return (
                      <tr key={user.id} className={selected ? 'bg-blue-50/55' : ''}>
                        <td className="py-3 pr-3"><div className="flex items-center gap-2.5"><span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${index % 3 === 0 ? 'bg-blue-100 text-blue-700' : index % 3 === 1 ? 'bg-emerald-100 text-emerald-700' : 'bg-violet-100 text-violet-700'}`}>{getInitials(user.fullName, user.email)}</span><div className="min-w-0"><p className="max-w-[155px] truncate font-bold text-[color:var(--hx-233657)]">{user.fullName || user.email.split('@')[0]}</p><p className="mt-0.5 max-w-[155px] truncate text-[10px] text-[color:var(--hx-8795aa)]">@{user.email.split('@')[0]}</p></div></div></td>
                        <td className="max-w-[190px] truncate px-3 py-3 text-[color:var(--hx-627392)]" title={user.email}>{user.email}</td>
                        <td className="px-3 py-3"><span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${isAdmin ? 'bg-violet-50 text-violet-700' : 'bg-blue-50 text-blue-700'}`}>{isAdmin ? 'Admin' : 'User'}</span></td>
                        <td className="px-3 py-3"><span className={`inline-flex min-w-[70px] justify-center rounded-full px-2.5 py-1 text-[10px] font-semibold ${rowStatus.className}`}>{rowStatus.label}</span></td>
                        <td className="px-3 py-3"><span className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-semibold ${user.emailVerifiedAt ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>{user.emailVerifiedAt ? 'Terverifikasi' : 'Belum'}</span></td>
                        <td className="px-3 py-3 text-center font-bold text-[color:var(--hx-40516f)]">{user.analysisCount}</td>
                        <td className="px-3 py-3 text-center font-bold text-[color:var(--hx-40516f)]">{user.creditBalance}</td>
                        <td className="whitespace-nowrap px-3 py-3 text-[color:var(--hx-627392)]">{formatDate(user.createdAt)}</td>
                        <td className="py-3 pl-3 text-center"><Link href={buildAdminUrl(currentFilters, { user: user.id })} scroll={false} aria-label={`Pilih ${user.fullName || user.email}`} className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-brand-700 hover:bg-blue-100"><MoreVerticalIcon className="h-4 w-4" /></Link></td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}

          <div className="flex flex-col justify-between gap-3 border-t border-[color:var(--hx-e7edf6)] px-5 py-4 sm:flex-row sm:items-center sm:px-6">
            <p className="text-[11px] text-[color:var(--hx-607ca7)]">Menampilkan {userRows.length} dari {filteredUsers.toLocaleString('id-ID')} pengguna</p>
            <div className="flex items-center gap-1.5">
              <Link href={buildAdminUrl(currentFilters, { page: Math.max(1, page - 1) })} scroll={false} aria-disabled={page === 1} className={`flex h-8 w-8 items-center justify-center rounded-lg border border-[color:var(--hx-d9e5f4)] ${page === 1 ? 'pointer-events-none text-[color:var(--hx-c0cad8)]' : 'text-brand-700 hover:bg-blue-50'}`}><ChevronLeftIcon className="h-4 w-4" /></Link>
              {Array.from({ length: Math.min(5, totalPages) }, (_, index) => {
                const start = Math.min(Math.max(1, page - 2), Math.max(1, totalPages - 4))
                const itemPage = start + index
                return <Link key={itemPage} href={buildAdminUrl(currentFilters, { page: itemPage })} scroll={false} className={`flex h-8 min-w-8 items-center justify-center rounded-lg px-2 text-xs font-semibold ${itemPage === page ? 'bg-brand-600 text-white' : 'border border-[color:var(--hx-d9e5f4)] text-[color:var(--hx-536785)] hover:bg-blue-50'}`}>{itemPage}</Link>
              })}
              <Link href={buildAdminUrl(currentFilters, { page: Math.min(totalPages, page + 1) })} scroll={false} aria-disabled={page === totalPages} className={`flex h-8 w-8 items-center justify-center rounded-lg border border-[color:var(--hx-d9e5f4)] ${page === totalPages ? 'pointer-events-none text-[color:var(--hx-c0cad8)]' : 'text-brand-700 hover:bg-blue-50'}`}><ChevronRightIcon className="h-4 w-4" /></Link>
            </div>
          </div>
        </Panel>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1.08fr)_minmax(380px,.92fr)]">
          <Panel className="p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3"><div><h2 className="text-lg font-extrabold text-[color:var(--hx-091b4a)]">Riwayat Aktivitas</h2><p className="mt-1 text-xs text-[color:var(--hx-607ca7)]">Menampilkan 10 aktivitas terbaru</p></div><ActivityIcon className="h-5 w-5 text-brand-600" /></div>
            <div className="mt-4 flex flex-wrap gap-1.5">
              {activityFilters.map((item) => <Link key={item.value} href={buildAdminUrl(currentFilters, { activity: item.value })} scroll={false} className={`rounded-lg px-2.5 py-1.5 text-[10px] font-semibold transition ${activity === item.value ? 'bg-brand-600 text-white' : 'border border-[color:var(--hx-d9e5f4)] text-[color:var(--hx-607293)] hover:bg-blue-50'}`}>{item.label}</Link>)}
            </div>
            <div className="mt-5 space-y-3">
              {activities.map((activity, index) => {
                const meta = activityStatusMeta(activity.status)
                return (
                  <Link key={activity.id} href={activity.href} className="relative flex gap-3 pl-1">
                    {index < activities.length - 1 && <span className="absolute left-[17px] top-9 h-[calc(100%+4px)] w-px bg-[color:var(--hx-dbe6f5)]" />}
                    <span className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${activity.type === 'payment' ? 'bg-amber-50 text-amber-600' : activity.type === 'account' || activity.type === 'signin' ? 'bg-blue-50 text-blue-600' : activity.type === 'credit' ? 'bg-violet-50 text-violet-600' : activity.status === 'failed' ? 'bg-red-50 text-red-600' : 'bg-emerald-50 text-emerald-600'}`}><ActivityGlyph type={activity.type} /></span>
                    <span className="min-w-0 flex-1"><span className="block text-[11px] font-semibold leading-4 text-[color:var(--hx-233657)]">{activity.title}</span><span className="mt-0.5 block truncate text-[10px] text-[color:var(--hx-8491a8)]">{activity.detail}</span></span>
                    <span className="shrink-0 text-right"><span className="block text-[10px] text-[color:var(--hx-8491a8)]">{formatRelativeTime(activity.date)}</span><span className={`mt-1 inline-flex rounded-full px-2 py-1 text-[9px] font-semibold ${meta.className}`}>{meta.label}</span></span>
                  </Link>
                )
              })}
              {activities.length === 0 && <p className="py-8 text-center text-xs text-[color:var(--hx-607ca7)]">Belum ada aktivitas.</p>}
            </div>
          </Panel>

          <Panel className="p-5 sm:p-6" >
            <div id="pengguna-detail" className="flex items-center justify-between"><h2 className="text-lg font-extrabold text-[color:var(--hx-091b4a)]">Detail Pengguna</h2><UserRoundIcon className="h-5 w-5 text-brand-600" /></div>
            {selectedUser ? (() => {
              const selectedStatus = userStatusMeta(getUserStatus(selectedUser))
              const selectedIsAdmin = adminEmails.includes(selectedUser.email.toLowerCase())
              return (
                <div className="mt-5">
                  <div className="flex items-center gap-4"><span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-100 to-violet-100 text-lg font-extrabold text-brand-700">{getInitials(selectedUser.fullName, selectedUser.email)}</span><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="truncate text-base font-extrabold text-[color:var(--hx-091b4a)]">{selectedUser.fullName || selectedUser.email.split('@')[0]}</h3><span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${selectedStatus.className}`}>{selectedStatus.label}</span></div><p className="mt-0.5 text-xs text-[color:var(--hx-607ca7)]">@{selectedUser.email.split('@')[0]} · {selectedIsAdmin ? 'Admin' : 'User'}</p><p className="mt-2 flex items-center gap-2 text-xs text-[color:var(--hx-536785)]"><MailIcon className="h-3.5 w-3.5 text-[color:var(--hx-8491a8)]" />{selectedUser.email}</p></div></div>
                  <div className="mt-5 grid grid-cols-2 gap-2"><div className="rounded-xl border border-[color:var(--hx-e1e9f4)] p-3"><p className="text-xl font-extrabold text-[color:var(--hx-091b4a)]">{selectedUser.analysisCount}</p><p className="mt-1 text-[10px] text-[color:var(--hx-607ca7)]">Total Analisis</p></div><div className="rounded-xl border border-[color:var(--hx-e1e9f4)] p-3"><p className="text-xl font-extrabold text-[color:var(--hx-091b4a)]">{selectedUser.completedAnalysisCount}</p><p className="mt-1 text-[10px] text-[color:var(--hx-607ca7)]">Analisis Selesai</p></div><div className="rounded-xl border border-[color:var(--hx-e1e9f4)] p-3"><p className="text-xl font-extrabold text-[color:var(--hx-091b4a)]">{selectedUser.creditBalance}</p><p className="mt-1 text-[10px] text-[color:var(--hx-607ca7)]">Kredit Tersedia</p></div><div className="rounded-xl border border-[color:var(--hx-e1e9f4)] p-3"><p className="text-lg font-extrabold text-[color:var(--hx-091b4a)]">{formatCurrency(selectedUser.totalTopUp)}</p><p className="mt-1 text-[10px] text-[color:var(--hx-607ca7)]">Total Top Up</p></div></div>
                  <div className="mt-4 space-y-2 rounded-xl bg-[color:var(--hx-f8faff)] p-3 text-[11px] text-[color:var(--hx-607293)]"><p className="flex items-center gap-2"><CalendarDaysIcon className="h-3.5 w-3.5 text-brand-600" />Bergabung {formatDate(selectedUser.createdAt)}</p><p className="flex items-center gap-2"><Clock3Icon className="h-3.5 w-3.5 text-brand-600" />Aktivitas terakhir {selectedUser.lastSeenAt ? formatRelativeTime(selectedUser.lastSeenAt) : 'belum tercatat'}</p><p className="flex items-center gap-2"><ShieldCheckIcon className="h-3.5 w-3.5 text-brand-600" />{selectedUser.deletedAt ? `Akun dihapus ${formatDate(selectedUser.deletedAt)}` : selectedUser.emailVerifiedAt ? `Email terverifikasi ${formatDate(selectedUser.emailVerifiedAt)}` : 'Email belum terverifikasi'}</p></div>
                  <div className="mt-5 border-t border-[color:var(--hx-e7edf6)] pt-4">
                    <h4 className="mb-3 text-sm font-extrabold text-[color:var(--hx-091b4a)]">Aksi Admin</h4>
                    <AdminUserActions
                      userId={selectedUser.id}
                      email={selectedUser.email}
                      latestAnalysisId={selectedLatestAnalysis?.id}
                      isSelf={selectedUser.id === admin.id}
                      isDeleted={Boolean(selectedUser.deletedAt)}
                    />
                  </div>
                </div>
              )
            })() : <div className="py-12 text-center"><UserRoundIcon className="mx-auto h-9 w-9 text-[color:var(--hx-a9b8cc)]" /><p className="mt-3 text-xs text-[color:var(--hx-607ca7)]">Pilih pengguna untuk melihat detail.</p></div>}
          </Panel>
      </div>

      <footer className="mt-5 flex flex-wrap items-center justify-between gap-3 pb-2 text-[10px] text-[color:var(--hx-8795aa)]"><p>Data dashboard berasal dari pengguna, analisis, transaksi pembayaran, dan klaim kampanye.</p><p>Auto-refresh setiap 15 detik</p></footer>
    </div>
  )
}
