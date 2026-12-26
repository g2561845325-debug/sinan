import { and, desc, eq, getTableColumns, inArray, isNull, sql } from "drizzle-orm"
import { z } from "zod"
import { reviews } from "@/db/schema/reviews"
import { publicReviewCompanyCondition } from "./review-visibility"
import { getBlockedReviewAuthorKeys, getPublicReviewMetadata, isReviewAuthorBlocked } from "./public-review-query"

export type ReviewSort = "latest" | "useful"
type Cursor = { at: string; id: string; votes: number }

export function parseReviewCursor(sort: ReviewSort, raw: string): Cursor | null {
  if (raw.length > 240 || !/^[A-Za-z0-9_-]+$/.test(raw)) return null
  try {
    const parts = Buffer.from(raw, "base64url").toString("utf8").split("|")
    if (parts.length !== (sort === "useful" ? 3 : 2)) return null
    const count = sort === "useful" ? parts.shift()! : "0"
    const [stamp, id] = parts
    if (!/^\d+$/.test(count) || !Number.isSafeInteger(Number(count)) || !z.uuid().safeParse(id).success) return null
    // Accept older millisecond timestamps on saved links as well.
    const at = /^\d{1,15}$/.test(stamp) ? new Date(Number(stamp)).toISOString() : stamp
    if (!z.iso.datetime().safeParse(at).success) return null
    return { at, id, votes: Number(count) }
  } catch {
    return null
  }
}

// SSR and API pagination share the same ordering, visibility and cursor.
// Never serialize these rows directly. Public views apply masking and remove identifiers.
export async function companyReviewPage(companyId: string, sort: ReviewSort, limit: number,
  viewer: Promise<{ userId: string } | null>, cursor?: Cursor | null) {
  const { db } = await import("@/db/client")
  const after = !cursor ? undefined : sort === "latest"
    ? sql`(${reviews.createdAt}, ${reviews.id}) < (${cursor.at}::timestamptz, ${cursor.id}::uuid)`
    : sql`(${reviews.usefulCount}, ${reviews.createdAt}, ${reviews.id}) < (${cursor.votes}::int, ${cursor.at}::timestamptz, ${cursor.id}::uuid)`
  const order = [desc(reviews.createdAt), desc(reviews.id)]
  if (sort === "useful") order.unshift(desc(reviews.usefulCount))
  const [rows, user] = await Promise.all([
    db.select({
      ...getTableColumns(reviews),
      // JavaScript Date truncates microseconds at a page boundary.
      cursorTime: sql<string>`to_char(${reviews.createdAt} at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`,
    }).from(reviews).where(and(
      eq(reviews.companyId, companyId),
      inArray(reviews.status, ["visible", "limited_visible"]),
      isNull(reviews.deletedAt),
      publicReviewCompanyCondition(), after,
    )).orderBy(...order).limit(limit + 1),
    viewer,
  ])
  const page = rows.slice(0, limit), last = page.at(-1)
  const blocked = await getBlockedReviewAuthorKeys(user?.userId)
  const visibleRows = page.filter(row => !isReviewAuthorBlocked(row, blocked))
  const metadata = await getPublicReviewMetadata(visibleRows, user?.userId)
  const nextCursor = rows.length > limit && last
    ? Buffer.from([...(sort === "useful" ? [last.usefulCount] : []), last.cursorTime, last.id].join("|")).toString("base64url")
    : null
  return { visibleRows, metadata, nextCursor }
}
