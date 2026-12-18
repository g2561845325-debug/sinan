CREATE TABLE "company_comments" (
  "id" uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  "company_id" uuid NOT NULL REFERENCES "companies"("id"),
  "parent_id" uuid,
  "author_user_id" uuid NOT NULL REFERENCES "users"("id"),
  "profile_id" uuid NOT NULL REFERENCES "anonymous_profiles"("id"),
  "content" text NOT NULL,
  "status" text NOT NULL DEFAULT 'pending',
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  "reviewed_by" uuid REFERENCES "users"("id"),
  "reviewed_at" timestamp with time zone,
  "deleted_at" timestamp with time zone,
  CONSTRAINT "company_comments_scope" UNIQUE ("company_id", "id"),
  CONSTRAINT "company_comments_thread" FOREIGN KEY ("company_id", "parent_id")
    REFERENCES "company_comments" ("company_id", "id"),
  CONSTRAINT "company_comments_status" CHECK ("status" IN ('pending','visible','rejected')),
  CONSTRAINT "company_comments_length" CHECK (char_length(trim("content")) BETWEEN 1 AND 300)
);
--> statement-breakpoint
CREATE INDEX "company_comments_feed" ON "company_comments" ("company_id","parent_id","created_at","id") WHERE "deleted_at" IS NULL;
--> statement-breakpoint
CREATE INDEX "company_comments_queue" ON "company_comments" ("created_at") WHERE "status" = 'pending' AND "deleted_at" IS NULL;
