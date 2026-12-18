import { after, NextRequest, NextResponse } from "next/server"
import { z } from "zod"

import { emailPattern, maxPasswordLength } from "@/lib/credentials"
import { clearAuthCookie } from "@/lib/server/auth"
import { limitAccountAction } from "@/lib/server/credentials"
import { emailRecoveryEnabled, issueRecoveryCode, resetPassword } from "@/lib/server/email-recovery"
import { sendMail } from "@/lib/server/mail"
import { checkPersistentRateLimit } from "@/lib/server/persistent-rate-limit"

const email = z.string().trim().max(254).regex(emailPattern).toLowerCase()
const recovery = z.discriminatedUnion("action", [
  z.object({ action: z.literal("request"), email }),
  z.object({
    action: z.literal("reset"), email, code: z.string().trim().toLowerCase().regex(/^[a-f0-9]{32}$/),
    newPassword: z.string().min(8).max(maxPasswordLength),
  }),
])

export async function POST(request: NextRequest) {
  const unavailable = () => NextResponse.json({ error: "密码找回暂不可用" }, { status: 503 })
  if (!emailRecoveryEnabled()) return unavailable()
  const input = recovery.safeParse(await request.json().catch(() => null))
  if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json" || !input.success) {
    return NextResponse.json({ error: "请检查邮箱、重置码和密码格式" }, { status: 400 })
  }
  const body = input.data
  const limit = await limitAccountAction(request, "recover:" + body.action, 5, 600)
  if (limit) return limit

  if (body.action === "request") {
    // Identical response for existing, unknown and rate-limited addresses.
    after(async () => {
      try {
        const mailbox = await checkPersistentRateLimit("recovery:" + body.email, { maxRequests: 3, windowSeconds: 3600 })
        if (mailbox.allowed) await issueRecoveryCode(body.email, sendMail)
      } catch {
        console.error("Password recovery delivery unavailable")
      }
    })
    return NextResponse.json({ accepted: true }, { status: 202 })
  }
  try {
    const success = await resetPassword(body.email, body.code, body.newPassword)
    if (!success) return NextResponse.json({ error: "重置码无效或已过期" }, { status: 400 })
    await clearAuthCookie()
    return NextResponse.json({ success: true })
  } catch {
    return unavailable()
  }
}
