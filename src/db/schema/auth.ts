import {
  pgTable,
  uuid,
  text,
  boolean,
  timestamp,
  integer,
  index,
  uniqueIndex,
} from 'drizzle-orm/pg-core'

export const users = pgTable(
  'users',
  {
    id: uuid('id').defaultRandom().primaryKey(),

    email: text('email').notNull(),
    passwordHash: text('password_hash'),

    // Identitas Google (sub = ID stabil akun Google, bukan email).
    // Nullable: akun email/password biasa tidak memilikinya.
    googleSub: text('google_sub'),

    avatarUrl: text('avatar_url'),

    fullName: text('full_name'),

    leaderboardVisible: boolean('leaderboard_visible').notNull().default(false),

    leaderboardAlias: text('leaderboard_alias'),

    emailVerifiedAt: timestamp('email_verified_at', {
      withTimezone: true,
    }),

    notificationsSeenAt: timestamp('notifications_seen_at', {
      withTimezone: true,
    }),

    deletedAt: timestamp('deleted_at', {
      withTimezone: true,
    }),

    createdAt: timestamp('created_at', {
      withTimezone: true,
    }).defaultNow().notNull(),

    updatedAt: timestamp('updated_at', {
      withTimezone: true,
    }).defaultNow().notNull(),
  },
  (table) => ({
    emailUnique: uniqueIndex('users_email_unique').on(table.email),

    googleSubUnique: uniqueIndex('users_google_sub_unique').on(
      table.googleSub,
    ),
  }),
)

export const sessions = pgTable(
  'sessions',
  {
    id: uuid('id').defaultRandom().primaryKey(),

    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),

    tokenHash: text('token_hash').notNull(),

    createdAt: timestamp('created_at', {
      withTimezone: true,
    }).defaultNow().notNull(),

    lastSeenAt: timestamp('last_seen_at', {
      withTimezone: true,
    }).defaultNow().notNull(),

    expiresAt: timestamp('expires_at', {
      withTimezone: true,
    }).notNull(),

    revokedAt: timestamp('revoked_at', {
      withTimezone: true,
    }),
  },
  (table) => ({
    tokenHashUnique: uniqueIndex('sessions_token_hash_unique').on(
      table.tokenHash,
    ),

    userIdIdx: index('sessions_user_id_idx').on(table.userId),

    expiresAtIdx: index('sessions_expires_at_idx').on(table.expiresAt),
  }),
)

export const emailVerificationTokens = pgTable(
  'email_verification_tokens',
  {
    id: uuid('id').defaultRandom().primaryKey(),

    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),

    tokenHash: text('token_hash').notNull(),

    createdAt: timestamp('created_at', {
      withTimezone: true,
    }).defaultNow().notNull(),

    expiresAt: timestamp('expires_at', {
      withTimezone: true,
    }).notNull(),

    usedAt: timestamp('used_at', {
      withTimezone: true,
    }),
  },
  (table) => ({
    tokenHashUnique: uniqueIndex(
      'email_verification_tokens_token_hash_unique',
    ).on(table.tokenHash),

    userIdIdx: index('email_verification_tokens_user_id_idx').on(
      table.userId,
    ),

    expiresAtIdx: index('email_verification_tokens_expires_at_idx').on(
      table.expiresAt,
    ),
  }),
)

export const emailChangeRequests = pgTable(
  'email_change_requests',
  {
    id: uuid('id').defaultRandom().primaryKey(),

    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),

    newEmail: text('new_email').notNull(),
    tokenHash: text('token_hash').notNull(),

    createdAt: timestamp('created_at', {
      withTimezone: true,
    }).defaultNow().notNull(),

    expiresAt: timestamp('expires_at', {
      withTimezone: true,
    }).notNull(),

    completedAt: timestamp('completed_at', {
      withTimezone: true,
    }),

    cancelledAt: timestamp('cancelled_at', {
      withTimezone: true,
    }),
  },
  (table) => ({
    tokenHashUnique: uniqueIndex(
      'email_change_requests_token_hash_unique',
    ).on(table.tokenHash),

    userIdIdx: index('email_change_requests_user_id_idx').on(
      table.userId,
    ),

    newEmailIdx: index('email_change_requests_new_email_idx').on(
      table.newEmail,
    ),

    expiresAtIdx: index('email_change_requests_expires_at_idx').on(
      table.expiresAt,
    ),
  }),
)

export const passwordResetTokens = pgTable(
  'password_reset_tokens',  {
    id: uuid('id').defaultRandom().primaryKey(),

    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),

    tokenHash: text('token_hash').notNull(),

    createdAt: timestamp('created_at', {
      withTimezone: true,
    }).defaultNow().notNull(),

    expiresAt: timestamp('expires_at', {
      withTimezone: true,
    }).notNull(),

    usedAt: timestamp('used_at', {
      withTimezone: true,
    }),
  },
  (table) => ({
    tokenHashUnique: uniqueIndex(
      'password_reset_tokens_token_hash_unique',
    ).on(table.tokenHash),

    userIdIdx: index('password_reset_tokens_user_id_idx').on(
      table.userId,
    ),

    expiresAtIdx: index('password_reset_tokens_expires_at_idx').on(
      table.expiresAt,
    ),
  }),
)

export const accountDeletionRequests = pgTable(
  'account_deletion_requests',
  {
    id: uuid('id').defaultRandom().primaryKey(),

    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),

    tokenHash: text('token_hash').notNull(),

    expiresAt: timestamp('expires_at', {
      withTimezone: true,
    }).notNull(),

    usedAt: timestamp('used_at', {
      withTimezone: true,
    }),

    createdAt: timestamp('created_at', {
      withTimezone: true,
    }).defaultNow().notNull(),
  },
  (table) => ({
    tokenHashUnique: uniqueIndex(
      'account_deletion_requests_token_hash_unique',
    ).on(table.tokenHash),

    userCreatedIdx: index('account_deletion_requests_user_created_idx').on(
      table.userId,
      table.createdAt.desc(),
    ),

    expiresAtIdx: index('account_deletion_requests_expires_at_idx').on(
      table.expiresAt,
    ),
  }),
)

/**
 * Window rate limiter berbasis DB: limit login/register/impor bertahan
 * antar deploy dan antar instance. Baris kedaluwarsa dibersihkan
 * probabilistik oleh rate-limit-store.
 */
export const rateLimitWindows = pgTable(
  'rate_limit_windows',
  {
    // Kunci berkarakter, mis. "login-ip:<digest>", "cv-import:<userId>".
    key: text('key').primaryKey(),

    count: integer('count').notNull().default(0),

    resetAt: timestamp('reset_at', { withTimezone: true }).notNull(),
  },
  (table) => ({
    resetAtIdx: index('rate_limit_windows_reset_at_idx').on(
      table.resetAt,
    ),
  }),
)
