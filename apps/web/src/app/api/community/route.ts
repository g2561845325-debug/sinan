import { and, eq, isNull } from "drizzle-orm"
import { z } from "zod"
import { NextRequest, NextResponse } from "next/server"
import { companyComments as posts, communityReactions as reactions } from "@/db/schema/company-comments"
import { postError, topics } from "@/lib/community"
import { getAuthUserFromRequest } from "@/lib/server/auth"
import { getOrCreateAnonymousProfile } from "@/lib/server/anonymous-profile"
import { openCompany } from "@/lib/server/company-comments"
import { previewLive, readablePost, timeline } from "@/lib/server/community"
import { checkPersistentRateLimit } from "@/lib/server/persistent-rate-limit"

const params = z.object({
  parent: z.uuid().optional(), thread: z.uuid().optional(), companyId: z.uuid().optional(),
  q: z.string().trim().max(100).optional(), topic: z.enum(topics).optional(),
  tab: z.enum(["latest", "popular", "following", "saved", "mine"]).default("latest"),
  offset: z.coerce.number().int().min(0).max(100000).default(0),
})
const message = z.object({
  companyId: z.uuid().nullable(), parentId: z.uuid().nullable(), topic: z.enum(topics),
  content: z.string().trim().min(1).max(1200),
}).strict()
const reaction = z.object({ id: z.uuid(), kind: z.enum(["like", "save"]), active: z.boolean() }).strict()
const respond = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } })
const fail = (error: string, status = 400) => respond({ error }, status)

async function handle(request: NextRequest) {
  if (!process.env.DATABASE_URL) return fail("社区暂时不可用", 503)
  try {
    const viewer = await getAuthUserFromRequest(request)
    const userId = viewer?.userId
    if (request.method === "GET") {
      const query = params.safeParse(Object.fromEntries(request.nextUrl.searchParams))
      if (!query.success) return fail("请检查筛选条件")
      const { parent, tab } = query.data
      if (!userId && ["following", "mine", "saved"].includes(tab)) return fail("请先登录", 401)
      if (parent && !await readablePost(parent, userId)) return fail("帖子已不可用", 404)
      return respond(await timeline(query.data, userId))
    }
    if (!userId) return fail("请先登录", 401)
    if (!request.headers.get("content-type")?.startsWith("application/json")) return fail("请求格式不正确", 415)
    if (Number(request.headers.get("content-length")) > 16384) return fail("内容过长", 413)
    const body = await request.json().catch(() => null)
    const { db } = await import("@/db/client")
    if (request.method === "DELETE") {
      const parsed = z.object({ id: z.uuid() }).safeParse(body)
      if (!parsed.success) return fail("缺少帖子编号")
      const [deleted] = await db.update(posts).set({ deletedAt: new Date() }).where(and(
        eq(posts.id, parsed.data.id), eq(posts.authorUserId, userId), isNull(posts.deletedAt),
      )).returning({ id: posts.id })
      return deleted ? respond({ deleted: true }) : fail("帖子不存在或无法删除", 404)
    }
    if (request.method === "PUT") {
      const parsed = reaction.safeParse(body)
      if (!parsed.success) return fail("无效操作")
      const { id, kind, active } = parsed.data
      const limit = await checkPersistentRateLimit("community-react:" + userId, { maxRequests: 90, windowSeconds: 60 })
      if (!limit.allowed) return fail("操作过于频繁，请稍后再试", 429)
      if (!await readablePost(id, userId)) return fail("帖子已不可用", 404)
      if (active) await db.insert(reactions).values({ userId, postId: id, kind }).onConflictDoNothing()
      else await db.delete(reactions).where(and(eq(reactions.postId, id), eq(reactions.userId, userId), eq(reactions.kind, kind)))
      return respond({ active })
    }
    const parsed = message.safeParse(body)
    if (!parsed.success) return fail("请检查发帖内容和长度")
    const { parentId, companyId, topic, content } = parsed.data
    const error = postError(content)
    if (error) return fail(error)
    const limited = await checkPersistentRateLimit("company-comments:" + userId, { maxRequests: 30, windowSeconds: 3600 })
    if (!limited.allowed) return fail("发言频繁，请稍后再试", 429)
    const root = parentId ? await readablePost(parentId, userId) : null
    if (parentId && (!root || root.companyId !== companyId)) return fail("帖子已不可用", 404)
    if (!parentId && companyId && !await openCompany(companyId)) return fail("该公司尚未开放", 404)
    const profile = await getOrCreateAnonymousProfile({ userId,
      scope: companyId ? { scopeType: "company", scopeId: companyId } : { scopeType: "global" } })
    const [created] = await db.insert(posts).values({
      companyId, parentId, topic: root?.topic ?? topic, content, authorUserId: userId, profileId: profile.id,
      status: previewLive ? "visible" : "pending",
    }).returning({ id: posts.id })
    return respond({ id: created.id, pending: !previewLive }, 201)
  } catch {
    console.error("Community request failed", request.method)
    return fail("社区暂时无法响应，请稍后重试", 503)
  }
}

export { handle as GET, handle as POST, handle as PUT, handle as DELETE }
