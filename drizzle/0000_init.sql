CREATE TABLE "account_deletion_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "email_change_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"new_email" text NOT NULL,
	"token_hash" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"completed_at" timestamp with time zone,
	"cancelled_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "email_verification_tokens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "password_reset_tokens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "rate_limit_windows" (
	"key" text PRIMARY KEY NOT NULL,
	"count" integer DEFAULT 0 NOT NULL,
	"reset_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"revoked_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"password_hash" text,
	"google_sub" text,
	"avatar_url" text,
	"full_name" text,
	"leaderboard_visible" boolean DEFAULT false NOT NULL,
	"leaderboard_alias" text,
	"email_verified_at" timestamp with time zone,
	"deleted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "analyses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"user_id" uuid NOT NULL,
	"resume_document_id" uuid,
	"access_method" text DEFAULT 'credit' NOT NULL,
	"ip_address" text,
	"candidate_name" text,
	"target_role" text NOT NULL,
	"career_level" text NOT NULL,
	"job_description" text,
	"cv_filename" text,
	"cv_storage_path" text,
	"cv_text" text,
	"completed_at" timestamp with time zone,
	"cv_file_purged_at" timestamp with time zone,
	"share_platform" text,
	"share_url" text,
	"share_proof_path" text,
	"share_status" text,
	"share_submitted_at" timestamp with time zone,
	"share_reviewed_at" timestamp with time zone,
	"share_reviewed_by" uuid,
	"share_rejection_reason" text,
	"share_approved_at" timestamp with time zone,
	"status" text DEFAULT 'queued' NOT NULL,
	"pipeline_state" jsonb,
	"result" jsonb,
	"error_message" text,
	"rubric_version" text,
	"taxonomy_version" text,
	"model_version" text,
	"prompt_version" text,
	CONSTRAINT "analyses_access_method_check" CHECK ("analyses"."access_method" IN (
        'share',
        'credit'
      )),
	CONSTRAINT "analyses_share_status_check" CHECK ("analyses"."share_status" IS NULL
        OR "analyses"."share_status" IN (
        'not_required',
        'awaiting_proof',
        'pending_review',
          'approved',
          'rejected'
        )),
	CONSTRAINT "analyses_status_check" CHECK ("analyses"."status" IN (
        'awaiting_share',
        'queued',
        'processing',
        'completed',
        'failed',
        'cancelled'
      ))
);
--> statement-breakpoint
CREATE TABLE "suggestion_cache" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"cache_key" text NOT NULL,
	"pattern_id" text NOT NULL,
	"payload" jsonb NOT NULL,
	"prompt_version" text NOT NULL,
	"model_version" text NOT NULL,
	"language" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "resume_documents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"resume_version_id" uuid NOT NULL,
	"document_type" text NOT NULL,
	"original_filename" text,
	"storage_path" text NOT NULL,
	"mime_type" text NOT NULL,
	"size_bytes" bigint,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "resume_versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"resume_id" uuid NOT NULL,
	"version_number" integer NOT NULL,
	"source_type" text NOT NULL,
	"schema_version" integer DEFAULT 1 NOT NULL,
	"content" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "resumes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"source_analysis_id" uuid,
	"title" text NOT NULL,
	"template_key" text,
	"editor_step" integer DEFAULT 1 NOT NULL,
	"is_primary" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "application_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"application_id" uuid NOT NULL,
	"event_type" text NOT NULL,
	"from_stage" text,
	"to_stage" text,
	"from_outcome" text,
	"to_outcome" text,
	"note" text,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "job_applications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"resume_document_id" uuid,
	"company_name" text NOT NULL,
	"role_title" text NOT NULL,
	"role_description" text,
	"job_url" text,
	"source" text,
	"applied_at" timestamp with time zone,
	"stage" text NOT NULL,
	"outcome" text NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "analysis_credit_grants" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"source_type" text NOT NULL,
	"source_id" text NOT NULL,
	"entitlement_id" uuid,
	"quantity" integer NOT NULL,
	"reserved_quantity" integer DEFAULT 0 NOT NULL,
	"consumed_quantity" integer DEFAULT 0 NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"expires_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "analysis_credit_grants_status_check" CHECK ("analysis_credit_grants"."status" IN ('active', 'exhausted', 'expired', 'revoked')),
	CONSTRAINT "analysis_credit_grants_quantity_check" CHECK ("analysis_credit_grants"."quantity" > 0 AND "analysis_credit_grants"."reserved_quantity" >= 0 AND "analysis_credit_grants"."consumed_quantity" >= 0 AND "analysis_credit_grants"."reserved_quantity" + "analysis_credit_grants"."consumed_quantity" <= "analysis_credit_grants"."quantity")
);
--> statement-breakpoint
CREATE TABLE "analysis_credit_usages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"credit_grant_id" uuid NOT NULL,
	"analysis_id" uuid NOT NULL,
	"idempotency_key" text NOT NULL,
	"quantity" integer DEFAULT 1 NOT NULL,
	"status" text DEFAULT 'reserved' NOT NULL,
	"reserved_at" timestamp with time zone DEFAULT now() NOT NULL,
	"consumed_at" timestamp with time zone,
	"released_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "analysis_credit_usages_status_check" CHECK ("analysis_credit_usages"."status" IN ('reserved', 'consumed', 'released')),
	CONSTRAINT "analysis_credit_usages_quantity_check" CHECK ("analysis_credit_usages"."quantity" > 0)
);
--> statement-breakpoint
CREATE TABLE "analysis_credit_voucher_redemptions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"voucher_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"reward_type" text DEFAULT 'credit' NOT NULL,
	"credit_quantity" integer NOT NULL,
	"credit_grant_id" uuid NOT NULL,
	"entitlement_id" uuid,
	"redeemed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "analysis_credit_voucher_redemptions_quantity_check" CHECK ("analysis_credit_voucher_redemptions"."credit_quantity" > 0),
	CONSTRAINT "analysis_credit_voucher_redemptions_reward_check" CHECK (("analysis_credit_voucher_redemptions"."reward_type" = 'credit' AND "analysis_credit_voucher_redemptions"."entitlement_id" IS NULL) OR ("analysis_credit_voucher_redemptions"."reward_type" = 'langkah_go' AND "analysis_credit_voucher_redemptions"."entitlement_id" IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE "analysis_credit_vouchers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"code_hash" text NOT NULL,
	"code_hint" text NOT NULL,
	"reward_type" text DEFAULT 'credit' NOT NULL,
	"credit_quantity" integer NOT NULL,
	"subscription_days" integer,
	"max_redemptions" integer NOT NULL,
	"redemption_count" integer DEFAULT 0 NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"starts_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone,
	"credit_expires_in_days" integer,
	"created_by" uuid NOT NULL,
	"internal_notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "analysis_credit_vouchers_quota_check" CHECK ("analysis_credit_vouchers"."credit_quantity" > 0 AND "analysis_credit_vouchers"."max_redemptions" > 0 AND "analysis_credit_vouchers"."redemption_count" >= 0 AND "analysis_credit_vouchers"."redemption_count" <= "analysis_credit_vouchers"."max_redemptions"),
	CONSTRAINT "analysis_credit_vouchers_reward_check" CHECK (("analysis_credit_vouchers"."reward_type" = 'credit' AND "analysis_credit_vouchers"."subscription_days" IS NULL) OR ("analysis_credit_vouchers"."reward_type" = 'langkah_go' AND "analysis_credit_vouchers"."subscription_days" > 0)),
	CONSTRAINT "analysis_credit_vouchers_status_check" CHECK ("analysis_credit_vouchers"."status" IN ('active', 'paused', 'revoked'))
);
--> statement-breakpoint
CREATE TABLE "campaign_reward_claims" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"campaign_code" text NOT NULL,
	"proof_path" text,
	"status" text DEFAULT 'pending_review' NOT NULL,
	"reward_quantity" integer NOT NULL,
	"credit_grant_id" uuid,
	"reviewed_by" uuid,
	"reviewed_at" timestamp with time zone,
	"rejection_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "campaign_reward_claims_status_check" CHECK ("campaign_reward_claims"."status" IN ('pending_review', 'approved', 'rejected')),
	CONSTRAINT "campaign_reward_claims_reward_check" CHECK ("campaign_reward_claims"."reward_quantity" > 0)
);
--> statement-breakpoint
CREATE TABLE "payment_orders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_id" text NOT NULL,
	"user_id" uuid NOT NULL,
	"product_id" uuid NOT NULL,
	"provider" text DEFAULT 'duitku' NOT NULL,
	"provider_txn_id" text,
	"method" text DEFAULT 'payment_link' NOT NULL,
	"expected_amount" bigint NOT NULL,
	"amount_paid" bigint,
	"provider_fee" bigint DEFAULT 0 NOT NULL,
	"tax_amount" bigint DEFAULT 0 NOT NULL,
	"total_payment" bigint,
	"currency" text DEFAULT 'IDR' NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"idempotency_key" text NOT NULL,
	"request_hash" text NOT NULL,
	"payment_link" text,
	"qr_string" text,
	"va_number" text,
	"is_sandbox" boolean DEFAULT false NOT NULL,
	"fulfilled_resource_type" text,
	"fulfilled_resource_id" uuid,
	"expires_at" timestamp with time zone,
	"completed_at" timestamp with time zone,
	"fulfilled_at" timestamp with time zone,
	"failure_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "payment_orders_amount_check" CHECK ("payment_orders"."expected_amount" > 0 AND "payment_orders"."provider_fee" >= 0 AND "payment_orders"."tax_amount" >= 0),
	CONSTRAINT "payment_orders_status_check" CHECK ("payment_orders"."status" IN ('pending', 'paid', 'fulfilled', 'expired', 'failed', 'refunded'))
);
--> statement-breakpoint
CREATE TABLE "payment_webhook_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"provider" text NOT NULL,
	"provider_event_key" text NOT NULL,
	"provider_txn_id" text,
	"order_id" text,
	"payload" jsonb NOT NULL,
	"status" text DEFAULT 'received' NOT NULL,
	"error_message" text,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL,
	"processed_at" timestamp with time zone,
	CONSTRAINT "payment_webhook_events_status_check" CHECK ("payment_webhook_events"."status" IN ('received', 'processed', 'ignored', 'failed'))
);
--> statement-breakpoint
CREATE TABLE "products" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"kind" text NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"price" bigint NOT NULL,
	"currency" text DEFAULT 'IDR' NOT NULL,
	"credit_quantity" integer DEFAULT 0 NOT NULL,
	"package_duration_days" integer,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "products_kind_check" CHECK ("products"."kind" IN ('package', 'analysis_credit_pack')),
	CONSTRAINT "products_price_nonnegative_check" CHECK ("products"."price" >= 0),
	CONSTRAINT "products_credit_nonnegative_check" CHECK ("products"."credit_quantity" >= 0),
	CONSTRAINT "products_duration_check" CHECK ("products"."package_duration_days" IS NULL OR "products"."package_duration_days" > 0),
	CONSTRAINT "products_currency_check" CHECK ("products"."currency" = 'IDR')
);
--> statement-breakpoint
CREATE TABLE "resume_ai_entitlements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"max_generations" integer DEFAULT 200 NOT NULL,
	"generation_count" integer DEFAULT 0 NOT NULL,
	"daily_limit" integer DEFAULT 60 NOT NULL,
	"hourly_attempt_limit" integer DEFAULT 20 NOT NULL,
	"period_attempt_limit" integer DEFAULT 500 NOT NULL,
	"valid_from" timestamp with time zone DEFAULT now() NOT NULL,
	"valid_until" timestamp with time zone NOT NULL,
	"purchased_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_used_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "resume_ai_entitlements_status_check" CHECK ("resume_ai_entitlements"."status" IN ('scheduled', 'active', 'expired', 'exhausted', 'suspended')),
	CONSTRAINT "resume_ai_entitlements_validity_check" CHECK ("resume_ai_entitlements"."valid_until" > "resume_ai_entitlements"."valid_from"),
	CONSTRAINT "resume_ai_entitlements_limits_check" CHECK ("resume_ai_entitlements"."max_generations" > 0 AND "resume_ai_entitlements"."generation_count" >= 0 AND "resume_ai_entitlements"."generation_count" <= "resume_ai_entitlements"."max_generations" AND "resume_ai_entitlements"."daily_limit" > 0 AND "resume_ai_entitlements"."hourly_attempt_limit" > 0 AND "resume_ai_entitlements"."period_attempt_limit" > 0)
);
--> statement-breakpoint
CREATE TABLE "resume_ai_generations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"entitlement_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"resume_id" uuid,
	"request_key" text NOT NULL,
	"section_type" text DEFAULT 'full_resume' NOT NULL,
	"status" text DEFAULT 'processing' NOT NULL,
	"result" jsonb,
	"failure_reason" text,
	"provider" text,
	"model" text,
	"input_tokens" integer,
	"output_tokens" integer,
	"estimated_cost" bigint,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"lease_expires_at" timestamp with time zone,
	"completed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "resume_ai_generations_status_check" CHECK ("resume_ai_generations"."status" IN ('processing', 'completed', 'failed'))
);
--> statement-breakpoint
CREATE TABLE "job_ingest_namespaces" (
	"provider" text NOT NULL,
	"namespace" text NOT NULL,
	"producer_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "job_ingest_namespaces_provider_namespace_pk" PRIMARY KEY("provider","namespace")
);
--> statement-breakpoint
CREATE TABLE "job_ingest_receipts" (
	"producer_id" text NOT NULL,
	"event_id" uuid NOT NULL,
	"job_key" text NOT NULL,
	"event_hash" text NOT NULL,
	"outcome" text NOT NULL,
	"committed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "job_ingest_receipts_producer_id_event_id_pk" PRIMARY KEY("producer_id","event_id"),
	CONSTRAINT "job_receipts_outcome_check" CHECK ("job_ingest_receipts"."outcome" IN ('applied', 'duplicate', 'stale'))
);
--> statement-breakpoint
CREATE TABLE "job_source_identity_state" (
	"job_key" text PRIMARY KEY NOT NULL,
	"provider" text NOT NULL,
	"namespace" text NOT NULL,
	"external_id" text NOT NULL,
	"producer_id" text NOT NULL,
	"revision" bigint NOT NULL,
	"state_hash" text NOT NULL,
	"status" text NOT NULL,
	"last_verified_at" timestamp with time zone NOT NULL,
	"job_id" uuid,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "job_identity_revision_check" CHECK ("job_source_identity_state"."revision" BETWEEN 1 AND 9007199254740991),
	CONSTRAINT "job_identity_status_check" CHECK ("job_source_identity_state"."status" IN ('active', 'closed'))
);
--> statement-breakpoint
CREATE TABLE "job_sources" (
	"job_key" text PRIMARY KEY NOT NULL,
	"job_id" uuid NOT NULL,
	"provider" text NOT NULL,
	"namespace" text NOT NULL,
	"external_id" text NOT NULL,
	"status" text NOT NULL,
	"revision" bigint NOT NULL,
	"last_verified_at" timestamp with time zone NOT NULL,
	"source_expires_at" timestamp with time zone,
	"expires_at" timestamp with time zone NOT NULL,
	"policy_version" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "job_sources_revision_check" CHECK ("job_sources"."revision" BETWEEN 1 AND 9007199254740991),
	CONSTRAINT "job_sources_status_check" CHECK ("job_sources"."status" IN ('active', 'closed'))
);
--> statement-breakpoint
CREATE TABLE "jobs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text NOT NULL,
	"company" text NOT NULL,
	"country_code" text NOT NULL,
	"city" text,
	"employment_type" text NOT NULL,
	"work_mode" text NOT NULL,
	"career_level" text NOT NULL,
	"payload" jsonb NOT NULL,
	"description_image_path" text,
	"description_image_mime" text,
	"description_image_alt" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "saved_jobs" (
	"user_id" uuid NOT NULL,
	"job_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "saved_jobs_user_id_job_id_pk" PRIMARY KEY("user_id","job_id")
);
--> statement-breakpoint
CREATE TABLE "blog_articles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"category" text NOT NULL,
	"tags" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"content" text NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"author_name" text DEFAULT 'Tim Langkah Karier' NOT NULL,
	"cover_image_path" text,
	"cover_image_mime" text,
	"author_id" uuid,
	"published_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "blog_articles_status_check" CHECK ("blog_articles"."status" IN ('draft', 'published'))
);
--> statement-breakpoint
CREATE TABLE "tryout_attempts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"access_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"exam_id" uuid NOT NULL,
	"attempt_number" integer NOT NULL,
	"status" text DEFAULT 'in_progress' NOT NULL,
	"phase" text DEFAULT 'section' NOT NULL,
	"current_section_index" integer DEFAULT 0 NOT NULL,
	"current_question_index" integer DEFAULT 0 NOT NULL,
	"content_snapshot" jsonb NOT NULL,
	"scoring_config" jsonb,
	"passing_score" integer NOT NULL,
	"is_ranked" boolean DEFAULT false NOT NULL,
	"answers" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"result" jsonb,
	"phase_ends_at" timestamp with time zone NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tryout_attempts_number_check" CHECK ("tryout_attempts"."attempt_number" >= 1),
	CONSTRAINT "tryout_attempts_status_check" CHECK ("tryout_attempts"."status" IN ('in_progress', 'completed')),
	CONSTRAINT "tryout_attempts_phase_check" CHECK ("tryout_attempts"."phase" IN ('section', 'break', 'completed')),
	CONSTRAINT "tryout_attempts_section_index_check" CHECK ("tryout_attempts"."current_section_index" >= 0),
	CONSTRAINT "tryout_attempts_question_index_check" CHECK ("tryout_attempts"."current_question_index" >= 0),
	CONSTRAINT "tryout_attempts_passing_score_check" CHECK ("tryout_attempts"."passing_score" BETWEEN 0 AND 100)
);
--> statement-breakpoint
CREATE TABLE "tryout_categories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tryout_category_topics" (
	"category_id" uuid NOT NULL,
	"topic_id" uuid NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "tryout_category_topics_pk" PRIMARY KEY("category_id","topic_id")
);
--> statement-breakpoint
CREATE TABLE "tryout_credit_usages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"access_id" uuid NOT NULL,
	"credit_grant_id" uuid NOT NULL,
	"quantity" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tryout_credit_usages_quantity_check" CHECK ("tryout_credit_usages"."quantity" > 0)
);
--> statement-breakpoint
CREATE TABLE "tryout_exam_questions" (
	"exam_id" uuid NOT NULL,
	"section_id" uuid NOT NULL,
	"question_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"weight" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "tryout_exam_questions_pk" PRIMARY KEY("exam_id","question_id"),
	CONSTRAINT "tryout_exam_questions_weight_check" CHECK ("tryout_exam_questions"."weight" BETWEEN 1 AND 100)
);
--> statement-breakpoint
CREATE TABLE "tryout_exam_sections" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"exam_id" uuid NOT NULL,
	"title" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"duration_minutes" integer DEFAULT 30 NOT NULL,
	"break_duration_minutes" integer DEFAULT 0 NOT NULL,
	"position" integer NOT NULL,
	CONSTRAINT "tryout_exam_sections_duration_check" CHECK ("tryout_exam_sections"."duration_minutes" BETWEEN 1 AND 300),
	CONSTRAINT "tryout_exam_sections_break_duration_check" CHECK ("tryout_exam_sections"."break_duration_minutes" BETWEEN 0 AND 30)
);
--> statement-breakpoint
CREATE TABLE "tryout_exams" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"category" text NOT NULL,
	"category_id" uuid NOT NULL,
	"access_type" text DEFAULT 'credit_only' NOT NULL,
	"credit_price" integer DEFAULT 2 NOT NULL,
	"discount_credit_price" integer,
	"discount_starts_at" timestamp with time zone,
	"discount_ends_at" timestamp with time zone,
	"instructions" text NOT NULL,
	"mode" text DEFAULT 'practice' NOT NULL,
	"simulation_opens_at" timestamp with time zone,
	"simulation_closes_at" timestamp with time zone,
	"duration_minutes" integer DEFAULT 30 NOT NULL,
	"passing_score" integer DEFAULT 65 NOT NULL,
	"attempt_limit" integer,
	"shuffle_questions" boolean DEFAULT false NOT NULL,
	"content" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"scoring_config" jsonb,
	"status" text DEFAULT 'draft' NOT NULL,
	"author_id" uuid,
	"published_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tryout_exams_status_check" CHECK ("tryout_exams"."status" IN ('draft', 'published')),
	CONSTRAINT "tryout_exams_duration_check" CHECK ("tryout_exams"."duration_minutes" BETWEEN 1 AND 300),
	CONSTRAINT "tryout_exams_passing_score_check" CHECK ("tryout_exams"."passing_score" BETWEEN 0 AND 100),
	CONSTRAINT "tryout_exams_attempt_limit_check" CHECK ("tryout_exams"."attempt_limit" IS NULL OR "tryout_exams"."attempt_limit" BETWEEN 1 AND 20),
	CONSTRAINT "tryout_exams_access_type_check" CHECK ("tryout_exams"."access_type" IN ('free', 'premium', 'credit_only')),
	CONSTRAINT "tryout_exams_credit_price_check" CHECK ("tryout_exams"."credit_price" BETWEEN 0 AND 100),
	CONSTRAINT "tryout_exams_access_price_check" CHECK (("tryout_exams"."access_type" = 'free' AND "tryout_exams"."credit_price" = 0) OR ("tryout_exams"."access_type" <> 'free' AND "tryout_exams"."credit_price" BETWEEN 1 AND 100)),
	CONSTRAINT "tryout_exams_discount_price_check" CHECK ("tryout_exams"."discount_credit_price" IS NULL OR ("tryout_exams"."discount_credit_price" BETWEEN 0 AND 99 AND "tryout_exams"."discount_credit_price" < "tryout_exams"."credit_price")),
	CONSTRAINT "tryout_exams_discount_window_check" CHECK (("tryout_exams"."discount_credit_price" IS NULL AND "tryout_exams"."discount_starts_at" IS NULL AND "tryout_exams"."discount_ends_at" IS NULL) OR ("tryout_exams"."discount_credit_price" IS NOT NULL AND "tryout_exams"."discount_starts_at" IS NOT NULL AND "tryout_exams"."discount_ends_at" IS NOT NULL AND "tryout_exams"."discount_ends_at" > "tryout_exams"."discount_starts_at")),
	CONSTRAINT "tryout_exams_mode_check" CHECK ("tryout_exams"."mode" IN ('practice', 'simulation')),
	CONSTRAINT "tryout_exams_simulation_window_check" CHECK ("tryout_exams"."mode" = 'practice' OR ("tryout_exams"."simulation_opens_at" IS NOT NULL AND "tryout_exams"."simulation_closes_at" IS NOT NULL AND "tryout_exams"."simulation_closes_at" > "tryout_exams"."simulation_opens_at"))
);
--> statement-breakpoint
CREATE TABLE "tryout_module_access" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"exam_id" uuid NOT NULL,
	"credit_quantity" integer DEFAULT 2 NOT NULL,
	"list_credit_quantity" integer DEFAULT 2 NOT NULL,
	"price_source" text DEFAULT 'regular' NOT NULL,
	"access_expires_at" timestamp with time zone,
	"attempt_limit" integer,
	"unlocked_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tryout_module_access_credit_check" CHECK ("tryout_module_access"."credit_quantity" BETWEEN 0 AND 100),
	CONSTRAINT "tryout_module_access_list_credit_check" CHECK ("tryout_module_access"."list_credit_quantity" BETWEEN 0 AND 100),
	CONSTRAINT "tryout_module_access_price_source_check" CHECK ("tryout_module_access"."price_source" IN ('free', 'regular', 'promotion', 'langkah_go')),
	CONSTRAINT "tryout_module_access_expiry_check" CHECK (("tryout_module_access"."price_source" = 'langkah_go' AND "tryout_module_access"."access_expires_at" IS NOT NULL) OR ("tryout_module_access"."price_source" <> 'langkah_go' AND "tryout_module_access"."access_expires_at" IS NULL)),
	CONSTRAINT "tryout_module_access_attempt_limit_check" CHECK ("tryout_module_access"."attempt_limit" IS NULL OR "tryout_module_access"."attempt_limit" BETWEEN 1 AND 20)
);
--> statement-breakpoint
CREATE TABLE "tryout_question_options" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"question_id" uuid NOT NULL,
	"label" text NOT NULL,
	"position" integer NOT NULL,
	"is_correct" boolean DEFAULT false NOT NULL,
	"score_value" integer,
	CONSTRAINT "tryout_question_options_position_check" CHECK ("tryout_question_options"."position" >= 0),
	CONSTRAINT "tryout_question_options_score_check" CHECK ("tryout_question_options"."score_value" IS NULL OR "tryout_question_options"."score_value" BETWEEN 0 AND 100)
);
--> statement-breakpoint
CREATE TABLE "tryout_questions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"topic_id" uuid NOT NULL,
	"question_type" text DEFAULT 'single_correct' NOT NULL,
	"subtopic_slug" text,
	"prompt" text NOT NULL,
	"question_image_id" uuid,
	"explanation" text NOT NULL,
	"explanation_image_id" uuid,
	"status" text DEFAULT 'active' NOT NULL,
	"author_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tryout_questions_type_check" CHECK ("tryout_questions"."question_type" IN ('single_correct', 'weighted_choice')),
	CONSTRAINT "tryout_questions_status_check" CHECK ("tryout_questions"."status" IN ('active', 'archived'))
);
--> statement-breakpoint
CREATE TABLE "tryout_topics" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "training_programs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"provider_name" text NOT NULL,
	"category" text NOT NULL,
	"delivery_mode" text NOT NULL,
	"city" text,
	"location_text" text,
	"level" text DEFAULT 'all' NOT NULL,
	"duration_text" text NOT NULL,
	"fee_type" text DEFAULT 'free' NOT NULL,
	"price_amount" integer,
	"certificate_available" boolean DEFAULT false NOT NULL,
	"topics" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"description" text NOT NULL,
	"registration_url" text NOT NULL,
	"start_at" timestamp with time zone,
	"registration_deadline" timestamp with time zone NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"image_path" text,
	"image_mime" text,
	"image_alt" text,
	"created_by" uuid,
	"published_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "training_programs_category_check" CHECK ("training_programs"."category" IN ('technology', 'business', 'career', 'language', 'design', 'other')),
	CONSTRAINT "training_programs_delivery_mode_check" CHECK ("training_programs"."delivery_mode" IN ('online', 'offline', 'hybrid')),
	CONSTRAINT "training_programs_level_check" CHECK ("training_programs"."level" IN ('all', 'beginner', 'intermediate', 'advanced')),
	CONSTRAINT "training_programs_fee_type_check" CHECK ("training_programs"."fee_type" IN ('free', 'paid')),
	CONSTRAINT "training_programs_price_check" CHECK (("training_programs"."fee_type" = 'free' AND "training_programs"."price_amount" IS NULL) OR ("training_programs"."fee_type" = 'paid' AND "training_programs"."price_amount" IS NOT NULL AND "training_programs"."price_amount" BETWEEN 1 AND 100000000)),
	CONSTRAINT "training_programs_status_check" CHECK ("training_programs"."status" IN ('draft', 'published'))
);
--> statement-breakpoint
CREATE TABLE "todo_completion_days" (
	"user_id" uuid NOT NULL,
	"day" date NOT NULL,
	"completions" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "todo_completion_days_user_id_day_pk" PRIMARY KEY("user_id","day")
);
--> statement-breakpoint
CREATE TABLE "todos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"source" text DEFAULT 'manual' NOT NULL,
	"kind" text DEFAULT 'manual' NOT NULL,
	"dedupe_key" text,
	"source_id" uuid,
	"title" text NOT NULL,
	"href" text,
	"due_at" date,
	"priority" boolean DEFAULT false NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"skipped_until" timestamp with time zone,
	"meta" jsonb,
	"done_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user_activity_days" (
	"user_id" uuid NOT NULL,
	"day" date NOT NULL,
	"source" text NOT NULL,
	"first_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_activity_days_pk" PRIMARY KEY("user_id","day","source")
);
--> statement-breakpoint
CREATE TABLE "learning_categories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"sort_order" integer DEFAULT 100 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "learning_course_versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"course_id" uuid NOT NULL,
	"version_number" integer NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"content" jsonb DEFAULT '{"modules":[]}'::jsonb NOT NULL,
	"published_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "learning_course_versions_status_check" CHECK ("learning_course_versions"."status" IN ('draft', 'published')),
	CONSTRAINT "learning_course_versions_number_check" CHECK ("learning_course_versions"."version_number" > 0)
);
--> statement-breakpoint
CREATE TABLE "learning_courses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"summary" text DEFAULT '' NOT NULL,
	"category_id" uuid,
	"status" text DEFAULT 'draft' NOT NULL,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "learning_courses_status_check" CHECK ("learning_courses"."status" IN ('draft', 'published', 'archived'))
);
--> statement-breakpoint
CREATE TABLE "learning_enrollments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"course_id" uuid NOT NULL,
	"course_version_id" uuid NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_opened_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone,
	CONSTRAINT "learning_enrollments_status_check" CHECK ("learning_enrollments"."status" IN ('active', 'completed'))
);
--> statement-breakpoint
CREATE TABLE "learning_lesson_progress" (
	"enrollment_id" uuid NOT NULL,
	"lesson_id" uuid NOT NULL,
	"completed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "learning_lesson_progress_pk" PRIMARY KEY("enrollment_id","lesson_id")
);
--> statement-breakpoint
CREATE TABLE "learning_media" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"mime" text NOT NULL,
	"byte_size" integer NOT NULL,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "learning_media_size_check" CHECK ("learning_media"."byte_size" BETWEEN 1 AND 5242880)
);
--> statement-breakpoint
CREATE TABLE "learning_quiz_attempts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"enrollment_id" uuid NOT NULL,
	"quiz_id" uuid NOT NULL,
	"answers" jsonb NOT NULL,
	"correct_count" integer NOT NULL,
	"total_count" integer NOT NULL,
	"passed" boolean NOT NULL,
	"submitted_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "account_deletion_requests" ADD CONSTRAINT "account_deletion_requests_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "email_change_requests" ADD CONSTRAINT "email_change_requests_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "email_verification_tokens" ADD CONSTRAINT "email_verification_tokens_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "password_reset_tokens" ADD CONSTRAINT "password_reset_tokens_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "analyses" ADD CONSTRAINT "analyses_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "analyses" ADD CONSTRAINT "analyses_resume_document_id_resume_documents_id_fk" FOREIGN KEY ("resume_document_id") REFERENCES "public"."resume_documents"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "analyses" ADD CONSTRAINT "analyses_share_reviewed_by_users_id_fk" FOREIGN KEY ("share_reviewed_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resume_documents" ADD CONSTRAINT "resume_documents_resume_version_id_resume_versions_id_fk" FOREIGN KEY ("resume_version_id") REFERENCES "public"."resume_versions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resume_versions" ADD CONSTRAINT "resume_versions_resume_id_resumes_id_fk" FOREIGN KEY ("resume_id") REFERENCES "public"."resumes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resumes" ADD CONSTRAINT "resumes_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resumes" ADD CONSTRAINT "resumes_source_analysis_id_analyses_id_fk" FOREIGN KEY ("source_analysis_id") REFERENCES "public"."analyses"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "application_events" ADD CONSTRAINT "application_events_application_id_job_applications_id_fk" FOREIGN KEY ("application_id") REFERENCES "public"."job_applications"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "job_applications" ADD CONSTRAINT "job_applications_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "job_applications" ADD CONSTRAINT "job_applications_resume_document_id_resume_documents_id_fk" FOREIGN KEY ("resume_document_id") REFERENCES "public"."resume_documents"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "analysis_credit_grants" ADD CONSTRAINT "analysis_credit_grants_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "analysis_credit_grants" ADD CONSTRAINT "analysis_credit_grants_entitlement_id_resume_ai_entitlements_id_fk" FOREIGN KEY ("entitlement_id") REFERENCES "public"."resume_ai_entitlements"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "analysis_credit_usages" ADD CONSTRAINT "analysis_credit_usages_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "analysis_credit_usages" ADD CONSTRAINT "analysis_credit_usages_credit_grant_id_analysis_credit_grants_id_fk" FOREIGN KEY ("credit_grant_id") REFERENCES "public"."analysis_credit_grants"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "analysis_credit_usages" ADD CONSTRAINT "analysis_credit_usages_analysis_id_analyses_id_fk" FOREIGN KEY ("analysis_id") REFERENCES "public"."analyses"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "analysis_credit_voucher_redemptions" ADD CONSTRAINT "analysis_credit_voucher_redemptions_voucher_id_analysis_credit_vouchers_id_fk" FOREIGN KEY ("voucher_id") REFERENCES "public"."analysis_credit_vouchers"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "analysis_credit_voucher_redemptions" ADD CONSTRAINT "analysis_credit_voucher_redemptions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "analysis_credit_voucher_redemptions" ADD CONSTRAINT "analysis_credit_voucher_redemptions_credit_grant_id_analysis_credit_grants_id_fk" FOREIGN KEY ("credit_grant_id") REFERENCES "public"."analysis_credit_grants"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "analysis_credit_voucher_redemptions" ADD CONSTRAINT "analysis_credit_voucher_redemptions_entitlement_id_resume_ai_entitlements_id_fk" FOREIGN KEY ("entitlement_id") REFERENCES "public"."resume_ai_entitlements"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "analysis_credit_vouchers" ADD CONSTRAINT "analysis_credit_vouchers_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "campaign_reward_claims" ADD CONSTRAINT "campaign_reward_claims_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "campaign_reward_claims" ADD CONSTRAINT "campaign_reward_claims_credit_grant_id_analysis_credit_grants_id_fk" FOREIGN KEY ("credit_grant_id") REFERENCES "public"."analysis_credit_grants"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "campaign_reward_claims" ADD CONSTRAINT "campaign_reward_claims_reviewed_by_users_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_orders" ADD CONSTRAINT "payment_orders_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_orders" ADD CONSTRAINT "payment_orders_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resume_ai_entitlements" ADD CONSTRAINT "resume_ai_entitlements_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resume_ai_generations" ADD CONSTRAINT "resume_ai_generations_entitlement_id_resume_ai_entitlements_id_fk" FOREIGN KEY ("entitlement_id") REFERENCES "public"."resume_ai_entitlements"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resume_ai_generations" ADD CONSTRAINT "resume_ai_generations_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resume_ai_generations" ADD CONSTRAINT "resume_ai_generations_resume_id_resumes_id_fk" FOREIGN KEY ("resume_id") REFERENCES "public"."resumes"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "job_source_identity_state" ADD CONSTRAINT "job_source_identity_state_job_id_jobs_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."jobs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "job_sources" ADD CONSTRAINT "job_sources_job_id_jobs_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."jobs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "saved_jobs" ADD CONSTRAINT "saved_jobs_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "saved_jobs" ADD CONSTRAINT "saved_jobs_job_id_jobs_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."jobs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blog_articles" ADD CONSTRAINT "blog_articles_author_id_users_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tryout_attempts" ADD CONSTRAINT "tryout_attempts_access_id_tryout_module_access_id_fk" FOREIGN KEY ("access_id") REFERENCES "public"."tryout_module_access"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tryout_attempts" ADD CONSTRAINT "tryout_attempts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tryout_attempts" ADD CONSTRAINT "tryout_attempts_exam_id_tryout_exams_id_fk" FOREIGN KEY ("exam_id") REFERENCES "public"."tryout_exams"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tryout_category_topics" ADD CONSTRAINT "tryout_category_topics_category_id_tryout_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."tryout_categories"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tryout_category_topics" ADD CONSTRAINT "tryout_category_topics_topic_id_tryout_topics_id_fk" FOREIGN KEY ("topic_id") REFERENCES "public"."tryout_topics"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tryout_credit_usages" ADD CONSTRAINT "tryout_credit_usages_access_id_tryout_module_access_id_fk" FOREIGN KEY ("access_id") REFERENCES "public"."tryout_module_access"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tryout_credit_usages" ADD CONSTRAINT "tryout_credit_usages_credit_grant_id_analysis_credit_grants_id_fk" FOREIGN KEY ("credit_grant_id") REFERENCES "public"."analysis_credit_grants"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tryout_exam_questions" ADD CONSTRAINT "tryout_exam_questions_exam_id_tryout_exams_id_fk" FOREIGN KEY ("exam_id") REFERENCES "public"."tryout_exams"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tryout_exam_questions" ADD CONSTRAINT "tryout_exam_questions_section_id_tryout_exam_sections_id_fk" FOREIGN KEY ("section_id") REFERENCES "public"."tryout_exam_sections"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tryout_exam_questions" ADD CONSTRAINT "tryout_exam_questions_question_id_tryout_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."tryout_questions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tryout_exam_sections" ADD CONSTRAINT "tryout_exam_sections_exam_id_tryout_exams_id_fk" FOREIGN KEY ("exam_id") REFERENCES "public"."tryout_exams"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tryout_exams" ADD CONSTRAINT "tryout_exams_category_id_tryout_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."tryout_categories"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tryout_exams" ADD CONSTRAINT "tryout_exams_author_id_users_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tryout_module_access" ADD CONSTRAINT "tryout_module_access_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tryout_module_access" ADD CONSTRAINT "tryout_module_access_exam_id_tryout_exams_id_fk" FOREIGN KEY ("exam_id") REFERENCES "public"."tryout_exams"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tryout_question_options" ADD CONSTRAINT "tryout_question_options_question_id_tryout_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."tryout_questions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tryout_questions" ADD CONSTRAINT "tryout_questions_topic_id_tryout_topics_id_fk" FOREIGN KEY ("topic_id") REFERENCES "public"."tryout_topics"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tryout_questions" ADD CONSTRAINT "tryout_questions_author_id_users_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "training_programs" ADD CONSTRAINT "training_programs_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "todo_completion_days" ADD CONSTRAINT "todo_completion_days_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "todos" ADD CONSTRAINT "todos_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_activity_days" ADD CONSTRAINT "user_activity_days_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "learning_course_versions" ADD CONSTRAINT "learning_course_versions_course_id_learning_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."learning_courses"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "learning_courses" ADD CONSTRAINT "learning_courses_category_id_learning_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."learning_categories"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "learning_courses" ADD CONSTRAINT "learning_courses_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "learning_enrollments" ADD CONSTRAINT "learning_enrollments_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "learning_enrollments" ADD CONSTRAINT "learning_enrollments_course_id_learning_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."learning_courses"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "learning_enrollments" ADD CONSTRAINT "learning_enrollments_course_version_id_learning_course_versions_id_fk" FOREIGN KEY ("course_version_id") REFERENCES "public"."learning_course_versions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "learning_lesson_progress" ADD CONSTRAINT "learning_lesson_progress_enrollment_id_learning_enrollments_id_fk" FOREIGN KEY ("enrollment_id") REFERENCES "public"."learning_enrollments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "learning_media" ADD CONSTRAINT "learning_media_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "learning_quiz_attempts" ADD CONSTRAINT "learning_quiz_attempts_enrollment_id_learning_enrollments_id_fk" FOREIGN KEY ("enrollment_id") REFERENCES "public"."learning_enrollments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "account_deletion_requests_token_hash_unique" ON "account_deletion_requests" USING btree ("token_hash");--> statement-breakpoint
CREATE INDEX "account_deletion_requests_user_created_idx" ON "account_deletion_requests" USING btree ("user_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "account_deletion_requests_expires_at_idx" ON "account_deletion_requests" USING btree ("expires_at");--> statement-breakpoint
CREATE UNIQUE INDEX "email_change_requests_token_hash_unique" ON "email_change_requests" USING btree ("token_hash");--> statement-breakpoint
CREATE INDEX "email_change_requests_user_id_idx" ON "email_change_requests" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "email_change_requests_new_email_idx" ON "email_change_requests" USING btree ("new_email");--> statement-breakpoint
CREATE INDEX "email_change_requests_expires_at_idx" ON "email_change_requests" USING btree ("expires_at");--> statement-breakpoint
CREATE UNIQUE INDEX "email_verification_tokens_token_hash_unique" ON "email_verification_tokens" USING btree ("token_hash");--> statement-breakpoint
CREATE INDEX "email_verification_tokens_user_id_idx" ON "email_verification_tokens" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "email_verification_tokens_expires_at_idx" ON "email_verification_tokens" USING btree ("expires_at");--> statement-breakpoint
CREATE UNIQUE INDEX "password_reset_tokens_token_hash_unique" ON "password_reset_tokens" USING btree ("token_hash");--> statement-breakpoint
CREATE INDEX "password_reset_tokens_user_id_idx" ON "password_reset_tokens" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "password_reset_tokens_expires_at_idx" ON "password_reset_tokens" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "rate_limit_windows_reset_at_idx" ON "rate_limit_windows" USING btree ("reset_at");--> statement-breakpoint
CREATE UNIQUE INDEX "sessions_token_hash_unique" ON "sessions" USING btree ("token_hash");--> statement-breakpoint
CREATE INDEX "sessions_user_id_idx" ON "sessions" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "sessions_expires_at_idx" ON "sessions" USING btree ("expires_at");--> statement-breakpoint
CREATE UNIQUE INDEX "users_email_unique" ON "users" USING btree ("email");--> statement-breakpoint
CREATE UNIQUE INDEX "users_google_sub_unique" ON "users" USING btree ("google_sub");--> statement-breakpoint
CREATE INDEX "analyses_user_created_idx" ON "analyses" USING btree ("user_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "analyses_resume_document_idx" ON "analyses" USING btree ("resume_document_id");--> statement-breakpoint
CREATE UNIQUE INDEX "analyses_one_active_per_user_idx" ON "analyses" USING btree ("user_id") WHERE "analyses"."status" IN (
          'awaiting_share',
          'queued',
          'processing'
        );--> statement-breakpoint
CREATE INDEX "analyses_cv_file_retention_idx" ON "analyses" USING btree ("completed_at") WHERE "analyses"."status" = 'completed' AND "analyses"."cv_storage_path" IS NOT NULL AND "analyses"."deleted_at" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "suggestion_cache_key_idx" ON "suggestion_cache" USING btree ("cache_key");--> statement-breakpoint
CREATE INDEX "suggestion_cache_expires_idx" ON "suggestion_cache" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "resume_documents_version_created_idx" ON "resume_documents" USING btree ("resume_version_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE UNIQUE INDEX "resume_versions_resume_version_unique" ON "resume_versions" USING btree ("resume_id","version_number");--> statement-breakpoint
CREATE INDEX "resumes_user_updated_idx" ON "resumes" USING btree ("user_id","updated_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "resumes_source_analysis_idx" ON "resumes" USING btree ("source_analysis_id");--> statement-breakpoint
CREATE UNIQUE INDEX "resumes_one_primary_per_user_idx" ON "resumes" USING btree ("user_id") WHERE "resumes"."is_primary" = true AND "resumes"."deleted_at" IS NULL;--> statement-breakpoint
CREATE INDEX "application_events_application_occurred_idx" ON "application_events" USING btree ("application_id","occurred_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "job_applications_user_created_idx" ON "job_applications" USING btree ("user_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "job_applications_user_stage_idx" ON "job_applications" USING btree ("user_id","stage");--> statement-breakpoint
CREATE INDEX "job_applications_user_outcome_idx" ON "job_applications" USING btree ("user_id","outcome");--> statement-breakpoint
CREATE UNIQUE INDEX "analysis_credit_grants_source_unique" ON "analysis_credit_grants" USING btree ("source_type","source_id");--> statement-breakpoint
CREATE INDEX "analysis_credit_grants_user_expiry_idx" ON "analysis_credit_grants" USING btree ("user_id","status","expires_at");--> statement-breakpoint
CREATE UNIQUE INDEX "analysis_credit_usages_request_unique" ON "analysis_credit_usages" USING btree ("user_id","idempotency_key");--> statement-breakpoint
CREATE UNIQUE INDEX "analysis_credit_usages_analysis_reserved_unique" ON "analysis_credit_usages" USING btree ("analysis_id") WHERE "analysis_credit_usages"."status" = 'reserved';--> statement-breakpoint
CREATE INDEX "analysis_credit_usages_analysis_created_idx" ON "analysis_credit_usages" USING btree ("analysis_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "analysis_credit_usages_user_created_idx" ON "analysis_credit_usages" USING btree ("user_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE UNIQUE INDEX "analysis_credit_voucher_redemptions_user_voucher_unique" ON "analysis_credit_voucher_redemptions" USING btree ("user_id","voucher_id");--> statement-breakpoint
CREATE UNIQUE INDEX "analysis_credit_voucher_redemptions_grant_unique" ON "analysis_credit_voucher_redemptions" USING btree ("credit_grant_id");--> statement-breakpoint
CREATE UNIQUE INDEX "analysis_credit_vouchers_code_hash_unique" ON "analysis_credit_vouchers" USING btree ("code_hash");--> statement-breakpoint
CREATE INDEX "analysis_credit_vouchers_status_expiry_idx" ON "analysis_credit_vouchers" USING btree ("status","expires_at");--> statement-breakpoint
CREATE INDEX "campaign_reward_claims_user_created_idx" ON "campaign_reward_claims" USING btree ("user_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "campaign_reward_claims_status_created_idx" ON "campaign_reward_claims" USING btree ("status","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_reward_claims_grant_unique" ON "campaign_reward_claims" USING btree ("credit_grant_id");--> statement-breakpoint
CREATE UNIQUE INDEX "payment_orders_order_unique" ON "payment_orders" USING btree ("order_id");--> statement-breakpoint
CREATE UNIQUE INDEX "payment_orders_idempotency_unique" ON "payment_orders" USING btree ("user_id","idempotency_key");--> statement-breakpoint
CREATE UNIQUE INDEX "payment_orders_provider_txn_unique" ON "payment_orders" USING btree ("provider","provider_txn_id");--> statement-breakpoint
CREATE INDEX "payment_orders_user_created_idx" ON "payment_orders" USING btree ("user_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "payment_orders_status_expires_idx" ON "payment_orders" USING btree ("status","expires_at");--> statement-breakpoint
CREATE UNIQUE INDEX "payment_webhook_events_event_unique" ON "payment_webhook_events" USING btree ("provider_event_key");--> statement-breakpoint
CREATE INDEX "payment_webhook_events_provider_txn_idx" ON "payment_webhook_events" USING btree ("provider","provider_txn_id");--> statement-breakpoint
CREATE UNIQUE INDEX "products_code_unique" ON "products" USING btree ("code");--> statement-breakpoint
CREATE INDEX "resume_ai_entitlements_user_created_idx" ON "resume_ai_entitlements" USING btree ("user_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "resume_ai_entitlements_status_expiry_idx" ON "resume_ai_entitlements" USING btree ("status","valid_until");--> statement-breakpoint
CREATE UNIQUE INDEX "resume_ai_entitlements_active_user_unique" ON "resume_ai_entitlements" USING btree ("user_id") WHERE "resume_ai_entitlements"."status" = 'active';--> statement-breakpoint
CREATE UNIQUE INDEX "resume_ai_generations_request_unique" ON "resume_ai_generations" USING btree ("request_key");--> statement-breakpoint
CREATE INDEX "resume_ai_generations_entitlement_created_idx" ON "resume_ai_generations" USING btree ("entitlement_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "resume_ai_generations_daily_usage_idx" ON "resume_ai_generations" USING btree ("entitlement_id","status","completed_at");--> statement-breakpoint
CREATE UNIQUE INDEX "resume_ai_generations_processing_user_unique" ON "resume_ai_generations" USING btree ("user_id") WHERE "resume_ai_generations"."status" = 'processing';--> statement-breakpoint
CREATE UNIQUE INDEX "job_identity_source_unique" ON "job_source_identity_state" USING btree ("provider","namespace","external_id");--> statement-breakpoint
CREATE UNIQUE INDEX "job_sources_identity_unique" ON "job_sources" USING btree ("provider","namespace","external_id");--> statement-breakpoint
CREATE UNIQUE INDEX "job_sources_job_unique" ON "job_sources" USING btree ("job_id");--> statement-breakpoint
CREATE INDEX "job_sources_visibility_idx" ON "job_sources" USING btree ("status","expires_at");--> statement-breakpoint
CREATE INDEX "jobs_created_at_idx" ON "jobs" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "jobs_company_idx" ON "jobs" USING btree ("company");--> statement-breakpoint
CREATE INDEX "saved_jobs_user_created_idx" ON "saved_jobs" USING btree ("user_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE UNIQUE INDEX "blog_articles_slug_unique" ON "blog_articles" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "blog_articles_publication_idx" ON "blog_articles" USING btree ("status","published_at");--> statement-breakpoint
CREATE UNIQUE INDEX "tryout_attempts_access_number_unique" ON "tryout_attempts" USING btree ("access_id","attempt_number");--> statement-breakpoint
CREATE UNIQUE INDEX "tryout_attempts_ranked_once" ON "tryout_attempts" USING btree ("exam_id","user_id") WHERE "tryout_attempts"."is_ranked";--> statement-breakpoint
CREATE INDEX "tryout_attempts_user_updated_idx" ON "tryout_attempts" USING btree ("user_id","updated_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "tryout_attempts_access_status_idx" ON "tryout_attempts" USING btree ("access_id","status");--> statement-breakpoint
CREATE UNIQUE INDEX "tryout_categories_slug_unique" ON "tryout_categories" USING btree ("slug");--> statement-breakpoint
CREATE UNIQUE INDEX "tryout_categories_name_unique" ON "tryout_categories" USING btree ("name");--> statement-breakpoint
CREATE INDEX "tryout_categories_active_order_idx" ON "tryout_categories" USING btree ("is_active","sort_order");--> statement-breakpoint
CREATE INDEX "tryout_category_topics_order_idx" ON "tryout_category_topics" USING btree ("category_id","sort_order");--> statement-breakpoint
CREATE UNIQUE INDEX "tryout_credit_usages_access_grant_unique" ON "tryout_credit_usages" USING btree ("access_id","credit_grant_id");--> statement-breakpoint
CREATE INDEX "tryout_credit_usages_grant_idx" ON "tryout_credit_usages" USING btree ("credit_grant_id");--> statement-breakpoint
CREATE UNIQUE INDEX "tryout_exam_questions_section_position_unique" ON "tryout_exam_questions" USING btree ("section_id","position");--> statement-breakpoint
CREATE INDEX "tryout_exam_questions_question_idx" ON "tryout_exam_questions" USING btree ("question_id");--> statement-breakpoint
CREATE UNIQUE INDEX "tryout_exam_sections_position_unique" ON "tryout_exam_sections" USING btree ("exam_id","position");--> statement-breakpoint
CREATE INDEX "tryout_exam_sections_exam_idx" ON "tryout_exam_sections" USING btree ("exam_id");--> statement-breakpoint
CREATE UNIQUE INDEX "tryout_exams_slug_unique" ON "tryout_exams" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "tryout_exams_publication_idx" ON "tryout_exams" USING btree ("status","published_at");--> statement-breakpoint
CREATE UNIQUE INDEX "tryout_module_access_user_exam_unique" ON "tryout_module_access" USING btree ("user_id","exam_id");--> statement-breakpoint
CREATE INDEX "tryout_module_access_user_unlocked_idx" ON "tryout_module_access" USING btree ("user_id","unlocked_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "tryout_module_access_user_expiry_idx" ON "tryout_module_access" USING btree ("user_id","access_expires_at");--> statement-breakpoint
CREATE UNIQUE INDEX "tryout_question_options_position_unique" ON "tryout_question_options" USING btree ("question_id","position");--> statement-breakpoint
CREATE INDEX "tryout_question_options_question_idx" ON "tryout_question_options" USING btree ("question_id");--> statement-breakpoint
CREATE INDEX "tryout_questions_topic_status_idx" ON "tryout_questions" USING btree ("topic_id","status");--> statement-breakpoint
CREATE UNIQUE INDEX "tryout_topics_slug_unique" ON "tryout_topics" USING btree ("slug");--> statement-breakpoint
CREATE UNIQUE INDEX "tryout_topics_name_unique" ON "tryout_topics" USING btree ("name");--> statement-breakpoint
CREATE INDEX "tryout_topics_active_idx" ON "tryout_topics" USING btree ("is_active","name");--> statement-breakpoint
CREATE UNIQUE INDEX "training_programs_slug_unique" ON "training_programs" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "training_programs_publication_idx" ON "training_programs" USING btree ("status","registration_deadline");--> statement-breakpoint
CREATE INDEX "training_programs_category_mode_idx" ON "training_programs" USING btree ("category","delivery_mode");--> statement-breakpoint
CREATE INDEX "todos_user_id_idx" ON "todos" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "todos_source_idx" ON "todos" USING btree ("source");--> statement-breakpoint
CREATE INDEX "todos_user_status_idx" ON "todos" USING btree ("user_id","status");--> statement-breakpoint
CREATE UNIQUE INDEX "todos_user_dedupe_key_unique_idx" ON "todos" USING btree ("user_id","dedupe_key") WHERE "todos"."dedupe_key" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "user_activity_days_user_day_idx" ON "user_activity_days" USING btree ("user_id","day" DESC NULLS LAST);--> statement-breakpoint
CREATE UNIQUE INDEX "learning_categories_slug_unique" ON "learning_categories" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "learning_categories_active_order_idx" ON "learning_categories" USING btree ("is_active","sort_order");--> statement-breakpoint
CREATE UNIQUE INDEX "learning_course_versions_number_unique" ON "learning_course_versions" USING btree ("course_id","version_number");--> statement-breakpoint
CREATE UNIQUE INDEX "learning_course_versions_one_draft" ON "learning_course_versions" USING btree ("course_id") WHERE "learning_course_versions"."status" = 'draft';--> statement-breakpoint
CREATE INDEX "learning_course_versions_published_idx" ON "learning_course_versions" USING btree ("course_id","status","version_number" DESC NULLS LAST);--> statement-breakpoint
CREATE UNIQUE INDEX "learning_courses_slug_unique" ON "learning_courses" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "learning_courses_status_idx" ON "learning_courses" USING btree ("status","updated_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "learning_courses_category_idx" ON "learning_courses" USING btree ("category_id");--> statement-breakpoint
CREATE UNIQUE INDEX "learning_enrollments_user_course_unique" ON "learning_enrollments" USING btree ("user_id","course_id");--> statement-breakpoint
CREATE INDEX "learning_enrollments_course_idx" ON "learning_enrollments" USING btree ("course_id");--> statement-breakpoint
CREATE INDEX "learning_quiz_attempts_enrollment_quiz_idx" ON "learning_quiz_attempts" USING btree ("enrollment_id","quiz_id","submitted_at" DESC NULLS LAST);
--> statement-breakpoint
INSERT INTO "learning_categories" ("slug", "name", "sort_order") VALUES
  ('fondasi-berpikir', 'Fondasi Berpikir', 10),
  ('pemrograman-teknologi', 'Pemrograman & Teknologi', 20),
  ('data-ai', 'Data & AI', 30),
  ('bisnis-keuangan', 'Bisnis & Keuangan', 40),
  ('desain-kreatif', 'Desain & Kreatif', 50),
  ('keterampilan-profesional', 'Keterampilan Profesional', 60),
  ('persiapan-karier', 'Persiapan Karier', 70)
ON CONFLICT ("slug") DO NOTHING;--> statement-breakpoint
INSERT INTO "tryout_categories" ("slug", "name", "description", "sort_order") VALUES
  ('persiapan-cpns', 'Persiapan CPNS', 'Latihan materi seleksi CPNS.', 1),
  ('seleksi-bumn', 'Seleksi BUMN', 'Latihan materi seleksi BUMN yang dapat diperbarui mengikuti ketentuan yang berlaku.', 2),
  ('psikotes-kerja', 'Psikotes Kerja', 'Latihan psikotes untuk proses rekrutmen kerja.', 3),
  ('tes-kemampuan-umum', 'Tes Kemampuan Umum', 'Latihan kemampuan umum lintas kebutuhan seleksi.', 4)
ON CONFLICT ("slug") DO NOTHING;--> statement-breakpoint
INSERT INTO "tryout_topics" ("slug", "name", "description") VALUES
  ('twk', 'Tes Wawasan Kebangsaan (TWK)', 'Materi wawasan kebangsaan untuk latihan CPNS.'),
  ('tiu', 'Tes Intelegensia Umum (TIU)', 'Materi intelegensia umum untuk latihan CPNS.'),
  ('tkp', 'Tes Karakteristik Pribadi (TKP)', 'Materi karakteristik pribadi dengan penilaian berbobot.'),
  ('kemampuan-dasar-bumn', 'Tes Kemampuan Dasar BUMN', 'Materi kemampuan dasar untuk latihan seleksi BUMN.'),
  ('core-values-bumn', 'Core Values BUMN', 'Materi nilai inti untuk latihan seleksi BUMN.'),
  ('verbal', 'Verbal', 'Kemampuan memahami dan mengolah informasi verbal.'),
  ('numerik', 'Numerik', 'Kemampuan mengolah angka dan informasi kuantitatif.'),
  ('logika-penalaran', 'Logika & Penalaran', 'Kemampuan bernalar dan menarik kesimpulan.'),
  ('spasial-figural', 'Spasial & Figural', 'Kemampuan memahami pola visual dan ruang.'),
  ('bahasa-inggris', 'Bahasa Inggris', 'Kemampuan dasar Bahasa Inggris.'),
  ('kepribadian', 'Kepribadian', 'Inventori kepribadian tanpa jawaban benar atau salah.')
ON CONFLICT ("slug") DO NOTHING;--> statement-breakpoint
INSERT INTO "tryout_category_topics" ("category_id", "topic_id", "sort_order")
SELECT category.id, topic.id, mapping.sort_order
FROM (VALUES
  ('persiapan-cpns', 'twk', 1),
  ('persiapan-cpns', 'tiu', 2),
  ('persiapan-cpns', 'tkp', 3),
  ('seleksi-bumn', 'kemampuan-dasar-bumn', 1),
  ('seleksi-bumn', 'core-values-bumn', 2),
  ('seleksi-bumn', 'numerik', 3),
  ('seleksi-bumn', 'bahasa-inggris', 4),
  ('psikotes-kerja', 'verbal', 1),
  ('psikotes-kerja', 'numerik', 2),
  ('psikotes-kerja', 'logika-penalaran', 3),
  ('psikotes-kerja', 'spasial-figural', 4),
  ('psikotes-kerja', 'kepribadian', 5),
  ('tes-kemampuan-umum', 'verbal', 1),
  ('tes-kemampuan-umum', 'numerik', 2),
  ('tes-kemampuan-umum', 'logika-penalaran', 3),
  ('tes-kemampuan-umum', 'spasial-figural', 4),
  ('tes-kemampuan-umum', 'bahasa-inggris', 5)
) AS mapping(category_slug, topic_slug, sort_order)
JOIN "tryout_categories" category ON category.slug = mapping.category_slug
JOIN "tryout_topics" topic ON topic.slug = mapping.topic_slug
ON CONFLICT DO NOTHING;
