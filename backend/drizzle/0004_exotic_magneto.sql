CREATE TABLE "bill_audits" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"service_id" uuid,
	"provider_name_raw" text,
	"city" text,
	"total_billed_inr" integer NOT NULL,
	"estimated_fair_min_inr" integer,
	"estimated_fair_max_inr" integer,
	"extracted_items" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"ocr_confidence" double precision DEFAULT 1 NOT NULL,
	"extraction_method" text DEFAULT 'manual' NOT NULL,
	"consent_to_anonymized_share" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "community_price_submissions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"submitted_by_user_id" uuid,
	"bill_audit_id" uuid,
	"provider_id" uuid NOT NULL,
	"service_id" uuid NOT NULL,
	"city" text NOT NULL,
	"room_category" "room_category",
	"reported_total_inr" integer NOT NULL,
	"outlier_score_mad" double precision,
	"status" text DEFAULT 'pending' NOT NULL,
	"moderation_note" text,
	"reviewed_by_user_id" uuid,
	"reviewed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "family_profiles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_user_id" uuid NOT NULL,
	"display_name" text NOT NULL,
	"relationship" text DEFAULT 'self' NOT NULL,
	"age_years" integer,
	"sex" text DEFAULT 'prefer_not_to_say' NOT NULL,
	"city" text,
	"state" text,
	"blood_group" text,
	"allergies" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"chronic_conditions" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"emergency_contact_name" text,
	"emergency_contact_phone" text,
	"is_primary" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "report_summaries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"profile_id" uuid,
	"report_type" text DEFAULT 'lab_report' NOT NULL,
	"plain_summary_en" text NOT NULL,
	"plain_summary_hi" text NOT NULL,
	"key_findings" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"questions_for_doctor" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"red_flags_detected" boolean DEFAULT false NOT NULL,
	"generation_method" text DEFAULT 'deterministic' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "scheme_catalog" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"name_hi" text NOT NULL,
	"authority" text NOT NULL,
	"official_url" text NOT NULL,
	"max_annual_cover_inr" integer,
	"rules_json" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"verification_status" text DEFAULT 'verified' NOT NULL,
	"last_verified_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "scheme_catalog_code_unique" UNIQUE("code")
);
--> statement-breakpoint
ALTER TABLE "care_plans" ADD COLUMN "profile_id" uuid;--> statement-breakpoint
ALTER TABLE "care_plans" ADD COLUMN "out_of_pocket_assumptions" jsonb;--> statement-breakpoint
ALTER TABLE "reminders" ADD COLUMN "notify_enabled" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "reminders" ADD COLUMN "notify_offset_minutes" integer DEFAULT 60 NOT NULL;--> statement-breakpoint
ALTER TABLE "reminders" ADD COLUMN "last_notified_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "reminders" ADD COLUMN "channel" text DEFAULT 'in_app' NOT NULL;--> statement-breakpoint
ALTER TABLE "bill_audits" ADD CONSTRAINT "bill_audits_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bill_audits" ADD CONSTRAINT "bill_audits_service_id_services_id_fk" FOREIGN KEY ("service_id") REFERENCES "public"."services"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "community_price_submissions" ADD CONSTRAINT "community_price_submissions_submitted_by_user_id_users_id_fk" FOREIGN KEY ("submitted_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "community_price_submissions" ADD CONSTRAINT "community_price_submissions_bill_audit_id_bill_audits_id_fk" FOREIGN KEY ("bill_audit_id") REFERENCES "public"."bill_audits"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "community_price_submissions" ADD CONSTRAINT "community_price_submissions_provider_id_providers_id_fk" FOREIGN KEY ("provider_id") REFERENCES "public"."providers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "community_price_submissions" ADD CONSTRAINT "community_price_submissions_service_id_services_id_fk" FOREIGN KEY ("service_id") REFERENCES "public"."services"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "community_price_submissions" ADD CONSTRAINT "community_price_submissions_reviewed_by_user_id_users_id_fk" FOREIGN KEY ("reviewed_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "family_profiles" ADD CONSTRAINT "family_profiles_owner_user_id_users_id_fk" FOREIGN KEY ("owner_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "report_summaries" ADD CONSTRAINT "report_summaries_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "report_summaries" ADD CONSTRAINT "report_summaries_profile_id_family_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."family_profiles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "bill_audits_user_idx" ON "bill_audits" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "community_submissions_status_idx" ON "community_price_submissions" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "community_submissions_provider_service_idx" ON "community_price_submissions" USING btree ("provider_id","service_id");--> statement-breakpoint
CREATE INDEX "family_profiles_owner_idx" ON "family_profiles" USING btree ("owner_user_id");--> statement-breakpoint
CREATE INDEX "report_summaries_user_idx" ON "report_summaries" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "scheme_catalog_code_idx" ON "scheme_catalog" USING btree ("code");--> statement-breakpoint
ALTER TABLE "care_plans" ADD CONSTRAINT "care_plans_profile_id_family_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."family_profiles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "care_plans_profile_idx" ON "care_plans" USING btree ("profile_id");