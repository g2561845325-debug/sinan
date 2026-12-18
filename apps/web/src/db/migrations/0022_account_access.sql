ALTER TABLE "users" ADD COLUMN "session_version" integer NOT NULL DEFAULT 0;
--> statement-breakpoint
CREATE TABLE "revoked_sessions" (
  "digest" text PRIMARY KEY,
  "expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE INDEX "revoked_sessions_expiry_idx" ON "revoked_sessions" ("expires_at");
--> statement-breakpoint
CREATE TABLE "company_favorites" (
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "company_id" uuid NOT NULL REFERENCES "companies"("id") ON DELETE CASCADE,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  PRIMARY KEY ("user_id", "company_id")
);
