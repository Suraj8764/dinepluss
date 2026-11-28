ALTER TABLE "restaurant_settings"
  ADD COLUMN IF NOT EXISTS "enable_voice_service_requests" boolean NOT NULL DEFAULT true;

ALTER TABLE "service_requests"
  ADD COLUMN IF NOT EXISTS "source" text NOT NULL DEFAULT 'tap',
  ADD COLUMN IF NOT EXISTS "transcript" text,
  ADD COLUMN IF NOT EXISTS "language" text,
  ADD COLUMN IF NOT EXISTS "request_count" integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS "last_requested_at" timestamp with time zone;
