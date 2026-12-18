import { and, eq } from "drizzle-orm"
import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"

import { companyFavorites } from "@/db/schema/account-access"
import { companies } from "@/db/schema/companies"
import { getAuthUserFromRequest } from "@/lib/server/auth"
import { favoriteCompaniesFor, reviewableCompany } from "@/lib/server/company-favorites"
import { listedCompanyById } from "@/lib/server/directory/visibility"
import { limitAccountAction } from "@/lib/server/credentials"

const unauthorized = () => NextResponse.json({ error: "请先登录" }, { status: 401 })

export async function GET(request: NextRequest) {
  const user = await getAuthUserFromRequest(request)
  if (!user) return unauthorized()
  const favorites = await favoriteCompaniesFor(user.userId)
  return NextResponse.json(favorites, { headers: { "Cache-Control": "private, no-store" } })
}

export async function PUT(request: NextRequest) {
  const user = await getAuthUserFromRequest(request)
  if (!user) return unauthorized()
  const input = z.object({ companyId: z.uuid(), saved: z.boolean() }).safeParse(await request.json().catch(() => null))
  if (!input.success) return NextResponse.json({ error: "参数无效" }, { status: 400 })
  const limited = await limitAccountAction(request, "favorite:" + user.userId, 60, 60)
  if (limited) return limited
  const { companyId, saved } = input.data
  const { db } = await import("@/db/client")
  if (saved) {
    const [company] = await db.select({ id: companies.id }).from(companies)
      .where(and(listedCompanyById(companyId), reviewableCompany))
    if (!company) return NextResponse.json({ error: "未找到公司" }, { status: 404 })
    await db.insert(companyFavorites).values({ companyId, userId: user.userId }).onConflictDoNothing()
  } else {
    await db.delete(companyFavorites).where(and(
      eq(companyFavorites.companyId, companyId), eq(companyFavorites.userId, user.userId),
    ))
  }
  return NextResponse.json({ saved })
}
