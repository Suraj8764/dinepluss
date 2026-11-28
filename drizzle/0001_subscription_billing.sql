ALTER TABLE "subscriptions" ADD COLUMN IF NOT EXISTS "current_period_end" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "subscriptions" ADD COLUMN IF NOT EXISTS "price_at_signup" integer;
--> statement-breakpoint
ALTER TABLE "subscriptions" ADD COLUMN IF NOT EXISTS "trial_used" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE "subscriptions" ADD COLUMN IF NOT EXISTS "trial_pass" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
UPDATE "subscriptions"
SET "current_period_end" = COALESCE("current_period_end", "renews_at", "trial_ends_at", "current_period_start" + interval '30 days'),
    "price_at_signup" = COALESCE("price_at_signup", "price_paise"),
    "status" = CASE lower("status")
      WHEN 'active' THEN 'ACTIVE'
      WHEN 'trial' THEN 'TRIAL'
      WHEN 'trialing' THEN 'TRIAL'
      WHEN 'due_soon' THEN 'DUE_SOON'
      WHEN 'past_due' THEN 'PAST_DUE'
      WHEN 'expired' THEN 'SUSPENDED'
      WHEN 'suspended' THEN 'SUSPENDED'
      WHEN 'cancelled' THEN 'CANCELLED'
      ELSE "status"
    END;
--> statement-breakpoint
ALTER TABLE "subscriptions" ALTER COLUMN "current_period_end" SET NOT NULL;
--> statement-breakpoint
ALTER TABLE "subscriptions" ALTER COLUMN "price_at_signup" SET NOT NULL;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "invoices" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "restaurant_id" uuid NOT NULL REFERENCES "restaurants"("id") ON DELETE CASCADE,
  "subscription_id" uuid NOT NULL REFERENCES "subscriptions"("id") ON DELETE CASCADE,
  "invoice_number" text NOT NULL UNIQUE,
  "plan_id" uuid NOT NULL REFERENCES "plans"("id") ON DELETE RESTRICT,
  "plan_name" text NOT NULL,
  "amount_paise" integer NOT NULL,
  "tax_paise" integer NOT NULL,
  "total_paise" integer NOT NULL,
  "currency" text DEFAULT 'INR' NOT NULL,
  "status" text DEFAULT 'pending' NOT NULL,
  "due_date" timestamp with time zone NOT NULL,
  "paid_at" timestamp with time zone,
  "payment_id" uuid,
  "period_start" timestamp with time zone NOT NULL,
  "period_end" timestamp with time zone NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "subscription_payments" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "restaurant_id" uuid NOT NULL REFERENCES "restaurants"("id") ON DELETE CASCADE,
  "subscription_id" uuid NOT NULL REFERENCES "subscriptions"("id") ON DELETE CASCADE,
  "invoice_id" uuid REFERENCES "invoices"("id") ON DELETE SET NULL,
  "amount_paise" integer NOT NULL,
  "method" text NOT NULL,
  "status" text DEFAULT 'pending' NOT NULL,
  "reference" text,
  "utr" text,
  "screenshot_url" text,
  "rejection_reason" text,
  "verified_by" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "verified_at" timestamp with time zone,
  "period_start" timestamp with time zone NOT NULL,
  "period_end" timestamp with time zone NOT NULL,
  "metadata" jsonb,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "invoices" DROP CONSTRAINT IF EXISTS "invoices_payment_id_subscription_payments_id_fk";
--> statement-breakpoint
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_payment_id_subscription_payments_id_fk" FOREIGN KEY ("payment_id") REFERENCES "subscription_payments"("id") ON DELETE SET NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "invoices_restaurant_id_status_idx" ON "invoices" USING btree ("restaurant_id", "status");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "invoices_due_date_status_idx" ON "invoices" USING btree ("due_date", "status");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "subscription_payments_restaurant_id_status_idx" ON "subscription_payments" USING btree ("restaurant_id", "status");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "subscription_payments_utr_idx" ON "subscription_payments" USING btree ("utr");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "subscription_payments_active_utr_uidx" ON "subscription_payments" USING btree ("utr") WHERE "utr" IS NOT NULL AND "status" IN ('claimed', 'paid', 'rejected');
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "subscription_payments_status_created_at_idx" ON "subscription_payments" USING btree ("status", "created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "subscriptions_status_current_period_end_idx" ON "subscriptions" USING btree ("status", "current_period_end");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "audit_logs_subscription_reminder_entity_uidx" ON "audit_logs" USING btree ("action", "entity_id") WHERE "action" = 'subscription.reminder';
