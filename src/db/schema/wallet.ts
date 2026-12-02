import { sql } from 'drizzle-orm'
import {
  bigint,
  boolean,
  check,
  integer,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core'

import { analyses } from './analyses'
import { users } from './auth'
import { resumes } from './resumes'

/**
 * Schema monetisasi Langkah Karier.
 *
 * Nama file dipertahankan agar migrasi dari kode MVP lama tetap mudah dilacak,
 * tetapi schema ini tidak lagi menyimpan wallet atau saldo Rupiah pengguna.
 */
export const products = pgTable(
  'products',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    code: text('code').notNull(),
    kind: text('kind').notNull(),
    name: text('name').notNull(),
    description: text('description'),
    price: bigint('price', { mode: 'number' }).notNull(),
    currency: text('currency').notNull().default('IDR'),
    creditQuantity: integer('credit_quantity').notNull().default(0),
    packageDurationDays: integer('package_duration_days'),
    active: boolean('active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    codeUnique: uniqueIndex('products_code_unique').on(table.code),
    kindCheck: check('products_kind_check', sql`${table.kind} IN ('package', 'analysis_credit_pack')`),
    priceCheck: check('products_price_nonnegative_check', sql`${table.price} >= 0`),
    creditCheck: check('products_credit_nonnegative_check', sql`${table.creditQuantity} >= 0`),
    durationCheck: check('products_duration_check', sql`${table.packageDurationDays} IS NULL OR ${table.packageDurationDays} > 0`),
    currencyCheck: check('products_currency_check', sql`${table.currency} = 'IDR'`),
  }),
)

export const paymentOrders = pgTable(
  'payment_orders',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    orderId: text('order_id').notNull(),
    userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'restrict' }),
    productId: uuid('product_id').notNull().references(() => products.id, { onDelete: 'restrict' }),
    provider: text('provider').notNull().default('duitku'),
    providerTxnId: text('provider_txn_id'),
    method: text('method').notNull().default('payment_link'),
    expectedAmount: bigint('expected_amount', { mode: 'number' }).notNull(),
    amountPaid: bigint('amount_paid', { mode: 'number' }),
    providerFee: bigint('provider_fee', { mode: 'number' }).notNull().default(0),
    taxAmount: bigint('tax_amount', { mode: 'number' }).notNull().default(0),
    totalPayment: bigint('total_payment', { mode: 'number' }),
    currency: text('currency').notNull().default('IDR'),
    status: text('status').notNull().default('pending'),
    idempotencyKey: text('idempotency_key').notNull(),
    requestHash: text('request_hash').notNull(),
    paymentLink: text('payment_link'),
    qrString: text('qr_string'),
    vaNumber: text('va_number'),
    isSandbox: boolean('is_sandbox').notNull().default(false),
    fulfilledResourceType: text('fulfilled_resource_type'),
    fulfilledResourceId: uuid('fulfilled_resource_id'),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    fulfilledAt: timestamp('fulfilled_at', { withTimezone: true }),
    failureReason: text('failure_reason'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    orderUnique: uniqueIndex('payment_orders_order_unique').on(table.orderId),
    idempotencyUnique: uniqueIndex('payment_orders_idempotency_unique').on(table.userId, table.idempotencyKey),
    providerTxnUnique: uniqueIndex('payment_orders_provider_txn_unique').on(table.provider, table.providerTxnId),
    userCreatedIdx: index('payment_orders_user_created_idx').on(table.userId, table.createdAt.desc()),
    statusExpiresIdx: index('payment_orders_status_expires_idx').on(table.status, table.expiresAt),
    amountCheck: check('payment_orders_amount_check', sql`${table.expectedAmount} > 0 AND ${table.providerFee} >= 0 AND ${table.taxAmount} >= 0`),
    statusCheck: check('payment_orders_status_check', sql`${table.status} IN ('pending', 'paid', 'fulfilled', 'expired', 'failed', 'refunded')`),
  }),
)

export const paymentWebhookEvents = pgTable(
  'payment_webhook_events',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    provider: text('provider').notNull(),
    providerEventKey: text('provider_event_key').notNull(),
    providerTxnId: text('provider_txn_id'),
    orderId: text('order_id'),
    payload: jsonb('payload').notNull(),
    status: text('status').notNull().default('received'),
    errorMessage: text('error_message'),
    receivedAt: timestamp('received_at', { withTimezone: true }).defaultNow().notNull(),
    processedAt: timestamp('processed_at', { withTimezone: true }),
  },
  (table) => ({
    eventUnique: uniqueIndex('payment_webhook_events_event_unique').on(table.providerEventKey),
    providerTxnIdx: index('payment_webhook_events_provider_txn_idx').on(table.provider, table.providerTxnId),
    statusCheck: check('payment_webhook_events_status_check', sql`${table.status} IN ('received', 'processed', 'ignored', 'failed')`),
  }),
)

export const resumeAiEntitlements = pgTable(
  'resume_ai_entitlements',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'restrict' }),
    status: text('status').notNull().default('active'),
    maxGenerations: integer('max_generations').notNull().default(200),
    generationCount: integer('generation_count').notNull().default(0),
    dailyLimit: integer('daily_limit').notNull().default(60),
    hourlyAttemptLimit: integer('hourly_attempt_limit').notNull().default(20),
    periodAttemptLimit: integer('period_attempt_limit').notNull().default(500),
    validFrom: timestamp('valid_from', { withTimezone: true }).defaultNow().notNull(),
    validUntil: timestamp('valid_until', { withTimezone: true }).notNull(),
    purchasedAt: timestamp('purchased_at', { withTimezone: true }).defaultNow().notNull(),
    lastUsedAt: timestamp('last_used_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    userCreatedIdx: index('resume_ai_entitlements_user_created_idx').on(table.userId, table.createdAt.desc()),
    statusExpiryIdx: index('resume_ai_entitlements_status_expiry_idx').on(table.status, table.validUntil),
    activeUserUnique: uniqueIndex('resume_ai_entitlements_active_user_unique').on(table.userId).where(sql`${table.status} = 'active'`),
    statusCheck: check('resume_ai_entitlements_status_check', sql`${table.status} IN ('scheduled', 'active', 'expired', 'exhausted', 'suspended')`),
    validityCheck: check('resume_ai_entitlements_validity_check', sql`${table.validUntil} > ${table.validFrom}`),
    limitsCheck: check('resume_ai_entitlements_limits_check', sql`${table.maxGenerations} > 0 AND ${table.generationCount} >= 0 AND ${table.generationCount} <= ${table.maxGenerations} AND ${table.dailyLimit} > 0 AND ${table.hourlyAttemptLimit} > 0 AND ${table.periodAttemptLimit} > 0`),
  }),
)

export const analysisCreditGrants = pgTable(
  'analysis_credit_grants',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'restrict' }),
    sourceType: text('source_type').notNull(),
    sourceId: text('source_id').notNull(),
    entitlementId: uuid('entitlement_id').references(() => resumeAiEntitlements.id, { onDelete: 'restrict' }),
    quantity: integer('quantity').notNull(),
    reservedQuantity: integer('reserved_quantity').notNull().default(0),
    consumedQuantity: integer('consumed_quantity').notNull().default(0),
    status: text('status').notNull().default('active'),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    sourceUnique: uniqueIndex('analysis_credit_grants_source_unique').on(table.sourceType, table.sourceId),
    userExpiryIdx: index('analysis_credit_grants_user_expiry_idx').on(table.userId, table.status, table.expiresAt),
    statusCheck: check('analysis_credit_grants_status_check', sql`${table.status} IN ('active', 'exhausted', 'expired', 'revoked')`),
    quantityCheck: check('analysis_credit_grants_quantity_check', sql`${table.quantity} > 0 AND ${table.reservedQuantity} >= 0 AND ${table.consumedQuantity} >= 0 AND ${table.reservedQuantity} + ${table.consumedQuantity} <= ${table.quantity}`),
  }),
)

export const analysisCreditUsages = pgTable(
  'analysis_credit_usages',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'restrict' }),
    creditGrantId: uuid('credit_grant_id').notNull().references(() => analysisCreditGrants.id, { onDelete: 'restrict' }),
    analysisId: uuid('analysis_id').notNull().references(() => analyses.id, { onDelete: 'restrict' }),
    idempotencyKey: text('idempotency_key').notNull(),
    quantity: integer('quantity').notNull().default(1),
    status: text('status').notNull().default('reserved'),
    reservedAt: timestamp('reserved_at', { withTimezone: true }).defaultNow().notNull(),
    consumedAt: timestamp('consumed_at', { withTimezone: true }),
    releasedAt: timestamp('released_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    requestUnique: uniqueIndex('analysis_credit_usages_request_unique').on(table.userId, table.idempotencyKey),
    analysisReservedUnique: uniqueIndex('analysis_credit_usages_analysis_reserved_unique').on(table.analysisId).where(sql`${table.status} = 'reserved'`),
    analysisCreatedIdx: index('analysis_credit_usages_analysis_created_idx').on(table.analysisId, table.createdAt.desc()),
    userCreatedIdx: index('analysis_credit_usages_user_created_idx').on(table.userId, table.createdAt.desc()),
    statusCheck: check('analysis_credit_usages_status_check', sql`${table.status} IN ('reserved', 'consumed', 'released')`),
    quantityCheck: check('analysis_credit_usages_quantity_check', sql`${table.quantity} > 0`),
  }),
)

export const resumeAiGenerations = pgTable(
  'resume_ai_generations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    entitlementId: uuid('entitlement_id').notNull().references(() => resumeAiEntitlements.id, { onDelete: 'restrict' }),
    userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'restrict' }),
    resumeId: uuid('resume_id').references(() => resumes.id, { onDelete: 'set null' }),
    requestKey: text('request_key').notNull(),
    sectionType: text('section_type').notNull().default('full_resume'),
    status: text('status').notNull().default('processing'),
    result: jsonb('result'),
    failureReason: text('failure_reason'),
    provider: text('provider'),
    model: text('model'),
    inputTokens: integer('input_tokens'),
    outputTokens: integer('output_tokens'),
    estimatedCost: bigint('estimated_cost', { mode: 'number' }),
    startedAt: timestamp('started_at', { withTimezone: true }).defaultNow().notNull(),
    leaseExpiresAt: timestamp('lease_expires_at', { withTimezone: true }),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    requestUnique: uniqueIndex('resume_ai_generations_request_unique').on(table.requestKey),
    entitlementCreatedIdx: index('resume_ai_generations_entitlement_created_idx').on(table.entitlementId, table.createdAt.desc()),
    dailyUsageIdx: index('resume_ai_generations_daily_usage_idx').on(table.entitlementId, table.status, table.completedAt),
    processingUserUnique: uniqueIndex('resume_ai_generations_processing_user_unique').on(table.userId).where(sql`${table.status} = 'processing'`),
    statusCheck: check('resume_ai_generations_status_check', sql`${table.status} IN ('processing', 'completed', 'failed')`),
  }),
)

export const analysisCreditVouchers = pgTable(
  'analysis_credit_vouchers',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    name: text('name').notNull(),
    codeHash: text('code_hash').notNull(),
    codeHint: text('code_hint').notNull(),
    rewardType: text('reward_type').notNull().default('credit'),
    creditQuantity: integer('credit_quantity').notNull(),
    subscriptionDays: integer('subscription_days'),
    maxRedemptions: integer('max_redemptions').notNull(),
    redemptionCount: integer('redemption_count').notNull().default(0),
    status: text('status').notNull().default('active'),
    startsAt: timestamp('starts_at', { withTimezone: true }).defaultNow().notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    creditExpiresInDays: integer('credit_expires_in_days'),
    createdBy: uuid('created_by').notNull().references(() => users.id, { onDelete: 'restrict' }),
    internalNotes: text('internal_notes'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    codeHashUnique: uniqueIndex('analysis_credit_vouchers_code_hash_unique').on(table.codeHash),
    statusExpiryIdx: index('analysis_credit_vouchers_status_expiry_idx').on(table.status, table.expiresAt),
    quotaCheck: check('analysis_credit_vouchers_quota_check', sql`${table.creditQuantity} > 0 AND ${table.maxRedemptions} > 0 AND ${table.redemptionCount} >= 0 AND ${table.redemptionCount} <= ${table.maxRedemptions}`),
    rewardCheck: check('analysis_credit_vouchers_reward_check', sql`(${table.rewardType} = 'credit' AND ${table.subscriptionDays} IS NULL) OR (${table.rewardType} = 'langkah_go' AND ${table.subscriptionDays} > 0)`),
    statusCheck: check('analysis_credit_vouchers_status_check', sql`${table.status} IN ('active', 'paused', 'revoked')`),
  }),
)

export const analysisCreditVoucherRedemptions = pgTable(
  'analysis_credit_voucher_redemptions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    voucherId: uuid('voucher_id').notNull().references(() => analysisCreditVouchers.id, { onDelete: 'restrict' }),
    userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'restrict' }),
    rewardType: text('reward_type').notNull().default('credit'),
    creditQuantity: integer('credit_quantity').notNull(),
    creditGrantId: uuid('credit_grant_id').notNull().references(() => analysisCreditGrants.id, { onDelete: 'restrict' }),
    entitlementId: uuid('entitlement_id').references(() => resumeAiEntitlements.id, { onDelete: 'restrict' }),
    redeemedAt: timestamp('redeemed_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    userVoucherUnique: uniqueIndex('analysis_credit_voucher_redemptions_user_voucher_unique').on(table.userId, table.voucherId),
    grantUnique: uniqueIndex('analysis_credit_voucher_redemptions_grant_unique').on(table.creditGrantId),
    quantityCheck: check('analysis_credit_voucher_redemptions_quantity_check', sql`${table.creditQuantity} > 0`),
    rewardCheck: check('analysis_credit_voucher_redemptions_reward_check', sql`(${table.rewardType} = 'credit' AND ${table.entitlementId} IS NULL) OR (${table.rewardType} = 'langkah_go' AND ${table.entitlementId} IS NOT NULL)`),
  }),
)

export const campaignRewardClaims = pgTable(
  'campaign_reward_claims',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'restrict' }),
    campaignCode: text('campaign_code').notNull(),
    proofPath: text('proof_path'),
    status: text('status').notNull().default('pending_review'),
    rewardQuantity: integer('reward_quantity').notNull(),
    creditGrantId: uuid('credit_grant_id').references(() => analysisCreditGrants.id, { onDelete: 'restrict' }),
    reviewedBy: uuid('reviewed_by').references(() => users.id, { onDelete: 'set null' }),
    reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
    rejectionReason: text('rejection_reason'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    userCreatedIdx: index('campaign_reward_claims_user_created_idx').on(table.userId, table.createdAt.desc()),
    statusCreatedIdx: index('campaign_reward_claims_status_created_idx').on(table.status, table.createdAt),
    grantUnique: uniqueIndex('campaign_reward_claims_grant_unique').on(table.creditGrantId),
    statusCheck: check('campaign_reward_claims_status_check', sql`${table.status} IN ('pending_review', 'approved', 'rejected')`),
    rewardCheck: check('campaign_reward_claims_reward_check', sql`${table.rewardQuantity} > 0`),
  }),
)
