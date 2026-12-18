import { ratingStats } from "../ratings"
import { and, eq, inArray, isNull, sql } from "drizzle-orm"

import { companies } from "@/db/schema/companies"
import { reviews } from "@/db/schema/reviews"
import type { CompanyListItem } from "@/lib/types"
import { previewDirectory, selectDirectory } from "./index"
import { listedCompany } from "./visibility"

export type DiscoveryCompany = Pick<CompanyListItem,
  "id" | "name" | "shortName" | "website" | "logoUrl" | "city" | "industry" | "reviewCount" | "directionScore" | "employeeStars" | "ratingCount"
>

export function visibleReviewStats(db: typeof import("@/db/client").db) {
  return db.select({
    companyId: reviews.companyId,
    count: sql<number>`count(*)::int`.as("visible_review_count"),
    score: sql<number>`round(avg(${reviews.directionScore})::numeric, 1)`.as("avg_direction"),
  }).from(reviews).where(and(
    inArray(reviews.status, ["visible", "limited_visible"]), isNull(reviews.deletedAt),
  )).groupBy(reviews.companyId).as("company_stats")
}

const limit = 12

export async function discoveryCompanies(recent = false): Promise<DiscoveryCompany[]> {
  if (!process.env.DATABASE_URL) {
    if (process.env.NEXT_PUBLIC_APP_ENV === "production") throw new Error("Directory unavailable")
    const { companies: rows } = selectDirectory(previewDirectory(), new URLSearchParams({
      view: "directory", sort: recent ? "recent" : "reviews",
    }))
    return rows.slice(0, limit).map(({ id, name, shortName, website, logoUrl, city, industry, reviewCount, directionScore }) =>
      ({ id, name, shortName, website, logoUrl, city, industry, reviewCount, directionScore }))
  }

  const { db } = await import("@/db/client")
  const stats = visibleReviewStats(db)
  const ratings = ratingStats(db)
  const order = recent ? [sql`${companies.createdAt} DESC`, sql`${companies.id} DESC`] : [
    sql`${ratings.count} DESC NULLS LAST`,
    sql`${stats.count} DESC NULLS LAST`,
    sql`CASE WHEN ${companies.source} = 'platform_seed' THEN 0 ELSE 1 END`,
    companies.id,
  ]
  // Rank across the public directory before applying the limit. No raw questionnaires.
  return db.select({
    id: companies.id, name: companies.name, shortName: companies.shortName,
    website: companies.website, logoUrl: companies.logoUrl, city: companies.city, industry: companies.industry,
    employeeStars: ratings.stars, ratingCount: sql<number>`coalesce(${ratings.count}, 0)`,
    reviewCount: sql<number>`coalesce(${stats.count}, 0)`,
    directionScore: sql<number>`coalesce(${stats.score}, 0)::float`,
  }).from(companies).leftJoin(stats, eq(stats.companyId, companies.id))
    .leftJoin(ratings, eq(ratings.companyId, companies.id))
    .where(and(listedCompany, eq(companies.reviewStatus, "reviewable"), isNull(companies.deletedAt)))
    .orderBy(...order).limit(limit)
}
