import { NextRequest, NextResponse } from "next/server"
import { clearAuthCookie, revokeSession } from "@/lib/server/auth"

export async function POST(request: NextRequest) {
  try {
    await revokeSession(request)
    await clearAuthCookie()
    return NextResponse.json({ success: true })
  } catch {
    return NextResponse.json({ error: "Service unavailable" }, { status: 503 })
  }
}
