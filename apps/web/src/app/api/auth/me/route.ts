import { NextRequest, NextResponse } from "next/server"
import { getAuthUserFromRequest } from "@/lib/server/auth"

export async function GET(request: NextRequest) {
  const current = await getAuthUserFromRequest(request)
  const user = current && {
    id: current.userId,
    displayName: current.displayName,
    role: current.role,
    trustLevel: current.trustLevel,
  }
  return NextResponse.json({ user }, { headers: { "Cache-Control": "private, no-store" } })
}
