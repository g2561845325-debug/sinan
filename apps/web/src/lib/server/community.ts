import { cookies } from "next/headers"
import { createHash } from "node:crypto"
import { and, desc, eq, isNull, or, sql } from "drizzle-orm"
import { alias } from "drizzle-orm/pg-core"
import { companyComments as posts } from "@/db/schema/company-comments"
import { companies } from "@/db/schema/companies"
import { listedCompany } from "./directory/visibility"
import { viewerFilter } from "./company-comments"
import type { Timeline } from "@/lib/community"

export const previewLive = process.env.NODE_ENV === "development" &&
  process.env.NEXT_PUBLIC_APP_ENV === "development" && process.env.COMMUNITY_PREVIEW_LIVE === "true"

const companyAccess = or(isNull(posts.companyId), and(listedCompany, eq(companies.reviewStatus, "reviewable"), isNull(companies.deletedAt)))

export async function readablePost(id: string, userId?: string) {
  const { db } = await import("@/db/client")
  const visible = await viewerFilter(userId)
  const [root] = await db.select({ id: posts.id, companyId: posts.companyId, topic: posts.topic })
    .from(posts).leftJoin(companies, eq(companies.id, posts.companyId))
    .where(and(eq(posts.id, id), isNull(posts.parentId), eq(posts.status, "visible"), visible(posts), companyAccess))
  return root
}

type Query = { companyId?: string; parent?: string; thread?: string; topic?: string; q?: string; tab: string; offset: number }
export async function timeline(query: Query, userId?: string): Promise<Timeline> {
  const { db } = await import("@/db/client")
  const visible = await viewerFilter(userId)
  const replies = alias(posts, "replies")
  const own = userId ? sql<boolean>`${posts.authorUserId} = ${userId}` : sql<boolean>`false`
  const reacted = (kind: "like" | "save") => userId ?
    sql<boolean>`exists (select 1 from community_reactions r where r.post_id = ${posts.id} and r.user_id = ${userId} and r.kind = ${kind})` :
    sql<boolean>`false`
  const likes = sql<number>`(select count(*)::int from community_reactions r where r.post_id = ${posts.id} and r.kind = 'like')`
  const replyQuery = db.select({ n: sql`count(*)::int` }).from(replies)
    .where(and(eq(replies.parentId, sql`"company_comments"."id"`), visible(replies)))
  const count = query.parent ? sql<number>`0` : sql<number>`(${replyQuery})`
  const name = sql<string | null>`coalesce(${companies.shortName}, ${companies.name})`
  const conditions = [
    companyAccess, visible(posts),
    query.parent ? eq(posts.parentId, query.parent) : isNull(posts.parentId),
    query.companyId ? eq(posts.companyId, query.companyId) : undefined,
    query.thread ? eq(posts.id, query.thread) : undefined,
    query.topic ? eq(posts.topic, query.topic) : undefined,
    query.q ? sql`strpos(lower(concat_ws(' ', ${name}, ${posts.content}, ${posts.topic})), lower(${query.q})) > 0` : undefined,
    query.tab === "saved" ? reacted("save") : undefined,
    query.tab === "mine" ? own : undefined,
    query.tab === "following" ? sql`exists (select 1 from company_favorites f where f.company_id = ${posts.companyId} and f.user_id = ${userId})` : undefined,
  ]
  const limit = 12
  const rows = await db.select({
    id: posts.id, companyId: posts.companyId, company: name, profile: posts.profileId, prompt: posts.prompt,
    topic: posts.topic, content: posts.content, createdAt: posts.createdAt, mine: own,
    pending: sql<boolean>`${posts.status} = 'pending'`,
    likes, liked: reacted("like"), saved: reacted("save"), replies: count,
    verified: sql<boolean>`exists (select 1 from company_verifications v where v.company_id = ${posts.companyId}
      and v.applicant_user_id = ${posts.authorUserId} and v.status = 'approved')`,
  }).from(posts).leftJoin(companies, eq(companies.id, posts.companyId)).where(and(...conditions))
    .orderBy(...(query.tab === "popular" ? [desc(sql`(${count} * 2 + ${likes})`)] : []), desc(posts.createdAt), desc(posts.id))
    .limit(limit + 1).offset(query.offset)
  return {
    live: previewLive, more: rows.length > limit,
    items: rows.slice(0, limit).map(({ profile, createdAt, ...post }) => ({
      ...post, mine: !!post.mine, createdAt: createdAt.toISOString(),
      label: post.prompt ? "在场提问" : !profile ? "已注销用户" :
        "匿名同事 " + createHash("sha256").update((post.companyId ?? "global") + profile).digest("hex").slice(0, 5).toUpperCase(),
    })),
  }
}

// Public first paint only. Authenticated feeds depend on author blocks, pending
// submissions and private reactions, and are fetched separately per account.
export async function guestTimeline(filters: Pick<Query, "topic" | "thread" | "companyId">) {
  if (!process.env.DATABASE_URL || (await cookies()).has("auth_token")) return undefined
  return timeline({ ...filters, offset: 0, tab: "latest" }).catch(() => undefined)
}
