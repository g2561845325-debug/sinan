import { randomBytes } from "node:crypto"
import { NextRequest, NextResponse } from "next/server"

import { users } from "@/db/schema/users"
import { hashPassword, setAuthCookie } from "@/lib/server/auth"
import { limitAccountAction, readCredentials } from "@/lib/server/credentials"
import { consumeInvite, findInvite, isInviteRequired } from "@/lib/server/invites"

export async function POST(request: NextRequest) {
  const body = await readCredentials(request)
  if (!body) return NextResponse.json({ error: "Invalid account or password" }, { status: 400 })
  const { email, phone, password, inviteCode } = body
  if (isInviteRequired() && !inviteCode) {
    return NextResponse.json({ error: "Invite code required" }, { status: 403 })
  }
  // Never turn a registration into a shared local demo account.
  if (!process.env.DATABASE_URL) return NextResponse.json({ error: "Service unavailable" }, { status: 503 })
  const limited = await limitAccountAction(request, "register", 3, 3600)
  if (limited) return limited

  const invalidInvite = () => NextResponse.json({ error: "Invalid or already used invite code" }, { status: 422 })
  try {
    const { db } = await import("@/db/client")
    const invite = inviteCode ? await findInvite(inviteCode) : null
    if (inviteCode && !invite) return invalidInvite()
    const passwordHash = await hashPassword(password)
    const user = await db.transaction(async (tx) => {
      // The partial unique indexes arbitrate concurrent registrations.
      const [created] = await tx.insert(users).values({
        email, phone, passwordHash,
        displayName: "在场用户 " + randomBytes(4).toString("hex").toUpperCase(),
        inviterUserId: invite?.inviterUserId ?? null,
      }).onConflictDoNothing().returning({
        id: users.id, displayName: users.displayName, role: users.role, trustLevel: users.trustLevel,
      })
      if (created && invite && !await consumeInvite(tx, invite.id, created.id)) {
        throw new Error("INVITE_ALREADY_CONSUMED")
      }
      return created
    })
    if (!user) return NextResponse.json({ error: "Email or phone already registered" }, { status: 409 })
    const token = await setAuthCookie({ userId: user.id, role: user.role })
    return NextResponse.json(
      { user, ...(request.headers.get("x-sinan-client") === "ios" ? { token } : {}) },
      { status: 201, headers: { "Cache-Control": "no-store" } },
    )
  } catch (error) {
    if (error instanceof Error && error.message === "INVITE_ALREADY_CONSUMED") return invalidInvite()
    // Drizzle errors can include query parameters containing private identifiers.
    console.error("Registration unavailable")
    return NextResponse.json({ error: "Service unavailable" }, { status: 503 })
  }
}
