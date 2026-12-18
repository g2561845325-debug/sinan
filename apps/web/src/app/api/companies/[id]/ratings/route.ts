import { and, eq, isNull } from "drizzle-orm"
import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { companyRatings } from "@/db/schema/company-ratings"
import { users } from "@/db/schema/users"
import { reviewRatingDimensionsSchema } from "@/lib/review-ratings"
import { getAuthUserFromRequest } from "@/lib/server/auth"
import { openCompany } from "@/lib/server/company-comments"
import { limitAccountAction } from "@/lib/server/credentials"
import { ratingSummary } from "@/lib/server/ratings"

type Context = { params: Promise<{ id: string }> }
const input = z.object({
  stars: z.number().int().min(1).max(5), dimensions: reviewRatingDimensionsSchema,
  role: z.enum(["current_employee", "former_employee", "intern"]),
}).strict()
const headers = { "Cache-Control": "private, no-store" }
const fail = (error: string, status: number) => NextResponse.json({ error }, { status, headers })

async function handler(request: NextRequest, { params }: Context) {
  const { id } = await params
  if (!z.uuid().safeParse(id).success) return fail("请选择有效的公司", 400)
  if (!process.env.DATABASE_URL) return fail("评分服务暂不可用", 503)
  try {
    const user = await getAuthUserFromRequest(request)
    if (!await openCompany(id)) return fail("该公司尚未开放评分", 404)
    const { db } = await import("@/db/client")
    if (request.method === "GET") {
      const [summary, own] = await Promise.all([
        ratingSummary(id),
        user ? db.select({ role: companyRatings.role, stars: companyRatings.stars, dimensions: companyRatings.dimensions })
          .from(companyRatings).where(and(eq(companyRatings.companyId, id), eq(companyRatings.userId, user.userId))) : [],
      ])
      return NextResponse.json({ summary, mine: own[0] ?? null }, { headers })
    }
    if (!user) return fail("请先登录", 401)
    if (!request.headers.get("content-type")?.startsWith("application/json")) return fail("请检查评分格式", 415)
    const parsed = input.safeParse(await request.json().catch(() => null))
    if (!parsed.success) return fail("请填写身份、总体评分和全部五项评分", 400)
    const limit = await limitAccountAction(request, "ratings:" + user.userId, 30, 3600)
    if (limit) return limit
    const updated = await db.transaction(async tx => {
      const [active] = await tx.select({ id: users.id }).from(users)
        .where(and(eq(users.id, user.userId), eq(users.status, "active"), isNull(users.deletedAt))).for("update")
      if (!active) return false
      await tx.insert(companyRatings).values({ ...parsed.data, userId: user.userId, companyId: id })
        .onConflictDoUpdate({
          target: [companyRatings.companyId, companyRatings.userId],
          set: { ...parsed.data, updatedAt: new Date() },
        })
      return true
    })
    if (!updated) return fail("请重新登录", 401)
    return NextResponse.json({ mine: parsed.data, summary: await ratingSummary(id) }, { headers })
  } catch {
    return fail("暂时无法处理评分，请稍后重试", 503)
  }
}

export { handler as GET, handler as PUT }
