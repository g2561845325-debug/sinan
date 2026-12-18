import { createHash } from "node:crypto"
import { and, desc, eq, isNull, notInArray, or, sql } from "drizzle-orm"
import { alias, type AnyPgColumn } from "drizzle-orm/pg-core"
import { companyComments as posts } from "@/db/schema/company-comments"
import { companies } from "@/db/schema/companies"
import { companyVerifications } from "@/db/schema/company-verifications"
import { commentPageSize, type CommentOrder, type CommentPage } from "@/lib/company-comments"
import { listedCompanyById } from "./directory/visibility"
import { getBlockedReviewAuthorKeys } from "./public-review-query"

export async function openCompany(companyId: string) {
  const { db } = await import("@/db/client")
  const [row] = await db.select({ id: companies.id }).from(companies)
    .where(and(listedCompanyById(companyId), eq(companies.reviewStatus, "reviewable"), isNull(companies.deletedAt)))
  return Boolean(row)
}

export async function viewerFilter(userId?: string) {
  const blocked = await getBlockedReviewAuthorKeys(userId)
  return (table: Record<"authorUserId" | "profileId" | "status" | "deletedAt", AnyPgColumn>) => and(
    isNull(table.deletedAt),
    or(eq(table.status, "visible"), userId
      ? and(eq(table.authorUserId, userId), eq(table.status, "pending")) : undefined),
    blocked.userIds.size ? or(isNull(table.authorUserId), notInArray(table.authorUserId, [...blocked.userIds])) : undefined,
    blocked.anonymousProfileIds.size ? or(isNull(table.profileId), notInArray(table.profileId, [...blocked.anonymousProfileIds])) : undefined,
  )
}

export async function availableThread(companyId: string, id: string, userId?: string) {
  const { db } = await import("@/db/client")
  const visible = await viewerFilter(userId)
  const [thread] = await db.select({ id: posts.id }).from(posts).where(and(
    eq(posts.id, id), eq(posts.companyId, companyId), isNull(posts.parentId), eq(posts.status, "visible"), visible(posts),
  ))
  return Boolean(thread)
}

export async function listComments(companyId: string, userId: string | undefined, parentId: string | null,
  order: CommentOrder, offset: number): Promise<CommentPage> {
  const { db } = await import("@/db/client")
  const visible = await viewerFilter(userId)
  const replies = alias(posts, "thread_replies")
  const count = db.select({ count: sql<number>`count(*)::int` }).from(replies)
    .where(and(eq(replies.companyId, companyId), eq(replies.parentId, posts.id), visible(replies)))
  const replyCount = parentId ? sql<number>`0` : sql<number>`(${count})`
  const verification = db.select({ id: companyVerifications.id }).from(companyVerifications).where(and(
    eq(companyVerifications.companyId, companyId), eq(companyVerifications.applicantUserId, posts.authorUserId),
    eq(companyVerifications.status, "approved"),
  ))
  const rows = await db.select({
    id: posts.id, parentId: posts.parentId, profileId: posts.profileId, content: posts.content, createdAt: posts.createdAt,
    mine: userId ? sql<boolean>`${posts.authorUserId} = ${userId}` : sql<boolean>`false`,
    verified: sql<boolean>`exists (${verification})`, pending: sql<boolean>`${posts.status} = 'pending'`,
    replyCount, total: sql<number>`count(*) over()::int`,
  }).from(posts).where(and(
    eq(posts.companyId, companyId), parentId ? eq(posts.parentId, parentId) : isNull(posts.parentId), visible(posts),
  )).orderBy(...(!parentId && order === "replies" ? [desc(replyCount)] : []), desc(posts.createdAt), desc(posts.id))
    .limit(commentPageSize).offset(offset)

  return {
    total: rows[0]?.total ?? 0,
    items: rows.map(({ profileId, createdAt, id, parentId, content, mine, verified, pending, replyCount }) => ({
      id, parentId, content, mine, verified, pending, replyCount, createdAt: createdAt.toISOString(),
      label: "匿名用户 " + createHash("sha256").update(companyId + (profileId ?? id)).digest("hex").slice(0, 4).toUpperCase(),
    })),
  }
}
