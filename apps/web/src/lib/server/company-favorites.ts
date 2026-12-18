import { and, desc, eq, isNull } from "drizzle-orm"

import { companyFavorites } from "@/db/schema/account-access"
import { companies } from "@/db/schema/companies"
import { listedCompany } from "./directory/visibility"

export const reviewableCompany = and(eq(companies.reviewStatus, "reviewable"), isNull(companies.deletedAt))

export async function favoriteCompaniesFor(userId: string) {
  const { db } = await import("@/db/client")
  const rows = await db.select({
    companyId: companies.id, companyName: companies.name, createdAt: companyFavorites.createdAt,
  }).from(companyFavorites)
    .innerJoin(companies, eq(companies.id, companyFavorites.companyId))
    .where(and(eq(companyFavorites.userId, userId), listedCompany, reviewableCompany))
    .orderBy(desc(companyFavorites.createdAt))
  return rows.map(row => ({ ...row, createdAt: row.createdAt.toISOString() }))
}
