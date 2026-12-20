ALTER TABLE "providers" ADD COLUMN "opening_hours" text;--> statement-breakpoint
ALTER TABLE "providers" ADD COLUMN "external_source" text;--> statement-breakpoint
ALTER TABLE "providers" ADD COLUMN "external_id" text;--> statement-breakpoint
ALTER TABLE "providers" ADD COLUMN "source_url" text;--> statement-breakpoint
ALTER TABLE "providers" ADD COLUMN "source_updated_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "providers" ADD COLUMN "last_synced_at" timestamp with time zone;--> statement-breakpoint
CREATE UNIQUE INDEX "providers_external_source_id_unique" ON "providers" USING btree ("external_source","external_id");