CREATE TABLE "password_resets" (
  "user_id" uuid PRIMARY KEY REFERENCES "users"("id") ON DELETE CASCADE,
  "digest" text NOT NULL,
  "session_version" integer NOT NULL,
  "expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE INDEX "password_resets_expiry_idx" ON "password_resets" ("expires_at");
