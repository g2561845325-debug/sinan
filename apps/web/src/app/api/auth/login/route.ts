import { NextRequest, NextResponse } from "next/server"
import { and, eq, isNull } from "drizzle-orm"
import { users } from "@/db/schema/users"
import { verifyPassword, setAuthCookie } from "@/lib/server/auth"
import { limitAccountAction, readCredentials } from "@/lib/server/credentials"
import { isDevAuthEnabled } from "@/lib/server/dev-auth"

export async function POST(request: NextRequest) {
  const nativeClient = request.headers.get("x-sinan-client") === "ios"
  const body = await readCredentials(request)
  if (!body) return NextResponse.json({ error: "Invalid account or password" }, { status: 400 })
  const { email, phone, password } = body
  const limited = await limitAccountAction(request, "login", 5, 60)
  if (limited) return limited

  // Explicit local-only preview mode. Missing production configuration must
  // fail closed instead of exposing hard-coded development identities.
  if (isDevAuthEnabled()) {
    const developerEmail = "developer@sinanapp.cn"
    const isDeveloperAccount =
      email === developerEmail && password === "sinan-dev-2026"

    if (isDeveloperAccount) {
      const token = await setAuthCookie({ userId: "dev-admin-001", role: "admin" })
      return NextResponse.json({
        user: {
          id: "dev-admin-001",
          displayName: "在场开发者",
          role: "admin",
        }, ...(nativeClient ? { token } : {}),
      })
    }

    const testEmail = "test@sinanapp.cn"
    const testPhone = "13800138000"
    const isTestAccount =
      (email === testEmail || phone === testPhone) && password === "test1234"

    if (isTestAccount) {
      const token = await setAuthCookie({ userId: "dev-user-001", role: "user" })
      return NextResponse.json({
        user: {
          id: "dev-user-001",
          displayName: "指路人#042",
          role: "user",
        }, ...(nativeClient ? { token } : {}),
      })
    }

    return NextResponse.json(
      { error: "Invalid local development credentials" },
      { status: 503 }
    )
  }

  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ error: "Service unavailable" }, { status: 503 })
  }

  try {
    const { db } = await import("@/db/client")

    const [user] = await db.select({
      id: users.id, displayName: users.displayName, role: users.role, trustLevel: users.trustLevel,
      passwordHash: users.passwordHash, sessionVersion: users.sessionVersion,
    }).from(users).where(and(
      isNull(users.deletedAt), eq(users.status, "active"),
      email ? eq(users.email, email) : eq(users.phone, phone!),
    )).limit(1)

    // Do one scrypt even on a miss to reduce timing differences.
    const dummy = "00".repeat(16) + ":" + "00".repeat(64)
    const valid = await verifyPassword(password, user?.passwordHash ?? dummy)
    if (!valid || !user?.passwordHash) {
      return NextResponse.json({ error: "Invalid credentials" }, { status: 401 })
    }
    await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, user.id))
    const token = await setAuthCookie({ userId: user.id, role: user.role, version: user.sessionVersion })
    return NextResponse.json({
      user: { id: user.id, displayName: user.displayName, role: user.role, trustLevel: user.trustLevel },
      ...(nativeClient ? { token } : {}),
    }, { headers: { "Cache-Control": "no-store" } })
  } catch {
    console.error("Login unavailable")
    return NextResponse.json({ error: "Service unavailable" }, { status: 503 })
  }
}
