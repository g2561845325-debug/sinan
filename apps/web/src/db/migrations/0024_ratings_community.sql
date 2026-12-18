CREATE TABLE "company_ratings" (
  "company_id" uuid NOT NULL REFERENCES "companies"("id") ON DELETE CASCADE,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "role" text NOT NULL CHECK ("role" IN ('current_employee','former_employee','intern')),
  "stars" integer NOT NULL CHECK ("stars" BETWEEN 1 AND 5),
  "dimensions" jsonb NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  PRIMARY KEY ("company_id","user_id")
);
--> statement-breakpoint
CREATE INDEX "company_ratings_mine" ON "company_ratings" ("user_id","updated_at" DESC);
--> statement-breakpoint
-- A dedicated rating replaces the same author's review scores for this employer.
-- Narrative review counts, moderation and original 0-10 scores stay intact.
CREATE VIEW company_rating_samples AS
  SELECT company_id, stars::numeric AS score, dimensions FROM company_ratings
  UNION ALL
  SELECT r.company_id, r.direction_score / 2, r.rating_dimensions FROM reviews r
  WHERE r.deleted_at IS NULL AND r.status IN ('visible', 'limited_visible')
    AND NOT EXISTS (SELECT 1 FROM company_ratings s WHERE s.company_id = r.company_id AND s.user_id = r.author_user_id);
--> statement-breakpoint
ALTER TABLE "company_comments"
  ALTER COLUMN "company_id" DROP NOT NULL,
  ALTER COLUMN "author_user_id" DROP NOT NULL,
  ALTER COLUMN "profile_id" DROP NOT NULL,
  ADD COLUMN "topic" text NOT NULL DEFAULT '工作日常',
  ADD COLUMN "prompt" boolean NOT NULL DEFAULT false,
  DROP CONSTRAINT "company_comments_length",
  ADD CONSTRAINT "company_comments_length" CHECK (char_length(trim("content")) BETWEEN 1 AND 1200),
  ADD CONSTRAINT "company_comments_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "company_comments"("id");
--> statement-breakpoint
CREATE INDEX "community_timeline" ON "company_comments" ("parent_id","created_at" DESC,"id" DESC)
  WHERE "deleted_at" IS NULL;
--> statement-breakpoint
CREATE TABLE "community_reactions" (
  "post_id" uuid NOT NULL REFERENCES "company_comments"("id") ON DELETE CASCADE,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "kind" text NOT NULL CHECK ("kind" IN ('like','save')),
  PRIMARY KEY ("post_id","user_id","kind")
);
--> statement-breakpoint
CREATE INDEX "community_saved" ON "community_reactions" ("user_id","kind","post_id");
