import { and, eq, gte, inArray, isNull, lt, sql } from "drizzle-orm"

import { companies } from "@/db/schema/companies"
import { reviews } from "@/db/schema/reviews"

export type MonthlyCompanyLeader = {
  id: string
  name: string
  city: string
  industry: string
  website: string | null
  logoUrl: string | null
  score: number
  reviewCount: number
}

export type MonthlyCompanyLeaders = {
  monthLabel: string
  leaders: MonthlyCompanyLeader[]
}

export function currentChinaMonth(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "numeric",
  }).formatToParts(now)
  const year = Number(parts.find((part) => part.type === "year")?.value)
  const month = Number(parts.find((part) => part.type === "month")?.value)
  const start = new Date(Date.UTC(year, month - 1, 1) - 8 * 60 * 60 * 1000)
  const end = new Date(Date.UTC(year, month, 1) - 8 * 60 * 60 * 1000)
  return { start, end, label: `${year}年${month}月` }
}

export async function getMonthlyCompanyLeaders(): Promise<MonthlyCompanyLeaders> {
  const month = currentChinaMonth()
  const empty = { monthLabel: month.label, leaders: [] }
  if (!process.env.DATABASE_URL) return empty

  try {
    const { db } = await import("@/db/client")
    const rows = await db
      .select({
        id: companies.id,
        name: companies.shortName,
        fullName: companies.name,
        city: companies.city,
        industry: companies.industry,
        website: companies.website,
        logoUrl: companies.logoUrl,
        score: sql<number>`round(avg(${reviews.directionScore})::numeric, 2)`,
        reviewCount: sql<number>`count(${reviews.id})`,
      })
      .from(reviews)
      .innerJoin(companies, eq(reviews.companyId, companies.id))
      .where(and(
        gte(reviews.createdAt, month.start),
        lt(reviews.createdAt, month.end),
        inArray(reviews.status, ["visible", "limited_visible"]),
        isNull(reviews.deletedAt),
        eq(companies.reviewStatus, "reviewable"),
        isNull(companies.deletedAt),
      ))
      .groupBy(companies.id)
      .having(sql`count(${reviews.id}) >= 3`)
      .orderBy(sql`avg(${reviews.directionScore}) DESC`, sql`count(${reviews.id}) DESC`)
      .limit(6)

    return {
      monthLabel: month.label,
      leaders: rows.map((row) => ({
        id: row.id,
        name: row.name ?? row.fullName,
        city: row.city,
        industry: row.industry,
        website: row.website,
        logoUrl: row.logoUrl,
        score: Number(row.score) / 2,
        reviewCount: Number(row.reviewCount),
      })),
    }
  } catch (error) {
    console.error("Monthly company leaderboard unavailable:", error)
    return empty
  }
}
