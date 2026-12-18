import { NextRequest, NextResponse } from "next/server"
import { and, eq, isNull } from "drizzle-orm"
import { z } from "zod"
import { companyComments as posts } from "@/db/schema/company-comments"
import { commentError } from "@/lib/company-comments"
import { getOrCreateAnonymousProfile } from "@/lib/server/anonymous-profile"
import { getAuthUserFromRequest } from "@/lib/server/auth"
import { availableThread, listComments, openCompany } from "@/lib/server/company-comments"
import { checkPersistentRateLimit } from "@/lib/server/persistent-rate-limit"

type Context = { params: Promise<{ id: string }> }
const uuid = z.string().uuid()
const query = z.object({
  parentId: uuid.optional(), order: z.enum(["latest", "replies"]).default("latest"),
  offset: z.coerce.number().int().min(0).max(1000000).default(0),
})
const submission = z.object({ parentId: uuid.nullable(), content: z.string().trim().max(300) }).strict()
const removal = z.object({ id: uuid }).strict()
const headers = { "Cache-Control": "private, no-store" }

function fail(error: string, status: number) {
  return NextResponse.json({ error }, { status, headers })
}

export async function GET(request: NextRequest, { params }: Context) {
  const { id } = await params
  const parsed = query.safeParse(Object.fromEntries(request.nextUrl.searchParams))
  if (!uuid.safeParse(id).success || !parsed.success) return fail("讨论参数不正确", 400)
  if (!process.env.DATABASE_URL) return fail("暂时无法读取讨论", 503)
  const { order, parentId, offset } = parsed.data
  try {
    const viewer = await getAuthUserFromRequest(request)
    if (!await openCompany(id)) return fail("该公司暂未开放讨论", 404)
    if (parentId && !await availableThread(id, parentId, viewer?.userId)) return fail("该讨论已不可用", 404)
    const data = await listComments(id, viewer?.userId, parentId ?? null, order, offset)
    return NextResponse.json(data, { headers })
  } catch {
    return fail("暂时无法读取讨论，请稍后重试", 503)
  }
}

async function write(request: NextRequest, { params }: Context) {
  const { id } = await params
  if (!uuid.safeParse(id).success) return fail("公司参数不正确", 400)
  const viewer = await getAuthUserFromRequest(request)
  if (!viewer) return fail("请先登录", 401)
  if (!process.env.DATABASE_URL) return fail("讨论区暂不可用", 503)
  if (!request.headers.get("content-type")?.startsWith("application/json")) return fail("请求格式不正确", 415)
  if (Number(request.headers.get("content-length")) > 8192) return fail("内容过长", 413)
  const body: unknown = await request.json().catch(() => null)
  const { userId } = viewer
  try {
    const { db } = await import("@/db/client")
    if (request.method === "DELETE") {
      const parsed = removal.safeParse(body)
      if (!parsed.success) return fail("请选择要撤回的内容", 400)
      const [removed] = await db.update(posts).set({ deletedAt: new Date() }).where(and(
        eq(posts.id, parsed.data.id), eq(posts.companyId, id), eq(posts.authorUserId, userId), isNull(posts.deletedAt),
      )).returning({ id: posts.id })
      if (!removed) return fail("内容不存在或无法撤回", 404)
      return NextResponse.json({ ok: true }, { headers })
    }
    const parsed = submission.safeParse(body)
    if (!parsed.success) return fail("请检查讨论内容和长度", 400)
    const { content, parentId } = parsed.data
    const error = commentError(content)
    if (error) return fail(error, 400)
    const limit = await checkPersistentRateLimit("company-comments:" + userId, { maxRequests: 30, windowSeconds: 3600 })
    if (!limit.allowed) return fail("发言太频繁，请稍后再试", 429)
    if (!await openCompany(id)) return fail("该公司暂未开放讨论", 404)
    if (parentId && !await availableThread(id, parentId, userId)) return fail("该讨论已不可用", 404)
    const profile = await getOrCreateAnonymousProfile({ userId, scope: { scopeType: "company", scopeId: id } })
    const [created] = await db.insert(posts).values({
      companyId: id, authorUserId: userId, profileId: profile.id, content, parentId, status: "pending",
    }).returning({ id: posts.id })
    return NextResponse.json({ id: created.id }, { status: 201, headers })
  } catch {
    return fail("操作未完成，请稍后重试", 503)
  }
}

export { write as POST, write as DELETE }
