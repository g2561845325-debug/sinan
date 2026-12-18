import { NextResponse } from "next/server"
import { z } from "zod"

import { emailPattern, maxPasswordLength, phonePattern } from "@/lib/credentials"
import { getRateLimitKey } from "./rate-limit"
import { checkPersistentRateLimit } from "./persistent-rate-limit"

const credentials = z.object({
  email: z.string().trim().max(254).regex(emailPattern).toLowerCase().optional(),
  phone: z.string().trim().regex(phonePattern).optional(),
  password: z.string().min(8).max(maxPasswordLength),
  inviteCode: z.string().trim().max(64).toUpperCase().optional(),
}).refine(({ email, phone }) => Boolean(email) !== Boolean(phone))

export async function readCredentials(request: Request) {
  if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json") return null
  const result = credentials.safeParse(await request.json().catch(() => null))
  return result.success ? result.data : null
}

export async function limitAccountAction(request: Request, action: string, maxRequests: number, windowSeconds: number) {
  const key = action + ":" + getRateLimitKey(request, action)
  const limit = await checkPersistentRateLimit(key, { maxRequests, windowSeconds })
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many attempts", retryAfter: limit.retryAfter },
      { status: 429, headers: { "Retry-After": String(limit.retryAfter) } },
    )
  }
}
