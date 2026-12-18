import { and, eq, isNull, sql } from "drizzle-orm"
import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"

import { users } from "@/db/schema/users"
import { maxPasswordLength } from "@/lib/credentials"
import { clearAuthCookie, getAuthUserFromRequest, hashPassword, verifyPassword } from "@/lib/server/auth"
import { limitAccountAction } from "@/lib/server/credentials"

const password = z.string().min(8).max(maxPasswordLength)
const change = z.object({ currentPassword: password, newPassword: password })

export async function POST(request: NextRequest) {
  const user = await getAuthUserFromRequest(request)
  if (!user) return NextResponse.json({ error: "请先登录" }, { status: 401 })
  const input = change.safeParse(await request.json().catch(() => null))
  if (!input.success || input.data.newPassword === input.data.currentPassword) {
    return NextResponse.json({ error: "请使用不同的新密码，长度为 8 至 256 位" }, { status: 400 })
  }
  const limited = await limitAccountAction(request, "password:" + user.userId, 5, 60)
  if (limited) return limited
  try {
    const { db } = await import("@/db/client")
    const [account] = await db.select({ hash: users.passwordHash })
      .from(users).where(eq(users.id, user.userId))
    if (!account?.hash || !await verifyPassword(input.data.currentPassword, account.hash)) {
      return NextResponse.json({ error: "当前密码不正确" }, { status: 403 })
    }
    const [updated] = await db.update(users).set({
      passwordHash: await hashPassword(input.data.newPassword),
      sessionVersion: sql`${users.sessionVersion} + 1`,
      updatedAt: new Date(),
    }).where(and(
      eq(users.id, user.userId), eq(users.passwordHash, account.hash),
      eq(users.status, "active"), isNull(users.deletedAt),
    )).returning({ id: users.id })
    if (!updated) return NextResponse.json({ error: "账号状态已更改，请重新登录" }, { status: 409 })
    await clearAuthCookie()
    return NextResponse.json({ success: true })
  } catch {
    return NextResponse.json({ error: "服务暂时不可用" }, { status: 503 })
  }
}
