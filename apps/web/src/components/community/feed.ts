import { useCallback, useEffect, useState } from "react"
import { getCommunityInsights } from "@/lib/glassdoor-insights"
import { companies, getDiscussionReplies, reviewDiscussions } from "@/lib/mock-data"
import type { ReviewListItem } from "@/lib/types"

type Company = { name: string; shortName?: string | null; city: string; industry: string }
type Review = ReviewListItem & { company: Company }
type Result = { reviews: Review[]; nextCursor: string | null }
type Replies = ReturnType<typeof getDiscussionReplies>

function countReplies(replies: Replies): number {
  return replies.reduce((sum, reply) => sum + 1 + countReplies(reply.replies ?? []), 0)
}

export const demoCompanies = new Map(companies.map(company => [company.id, company]))
// Exclude the moderation and sorting fixtures from the reader-facing preview.
const examples = getCommunityInsights(companies, reviewDiscussions)
  .filter(item => !item.tags.some(tag => ["高赞补充", "最新追问", "打码展示"].includes(tag)))
  .map(item => {
    const replies = getDiscussionReplies(item.discussionId)
    const company = demoCompanies.get(item.companyId)!
    return {
      id: item.discussionId, companyId: item.companyId, company, tags: item.tags,
      content: item.content, date: item.createdAt, useful: item.usefulCount, city: company.city,
      replies: countReplies(replies), preview: replies[0], demo: item,
    }
  })

function reviewEntry(review: Review) {
  return {
    id: review.id, companyId: review.companyId, company: review.company, tags: review.tags ?? [],
    city: review.city || review.company.city, date: review.createdAt, useful: review.usefulCount,
    content: [review.title, review.content ?? review.summary, review.jobTitle].join(" "),
    replies: review.discussionCount, review,
  }
}

export type Entry = (typeof examples)[number] | ReturnType<typeof reviewEntry>

export function topTopics(entries: Entry[]) {
  const counts = new Map<string, number>()
  for (const entry of entries) {
    for (const tag of new Set(entry.tags)) counts.set(tag, (counts.get(tag) ?? 0) + 1)
  }
  return [...counts].sort((a, b) => b[1] - a[1]).slice(0, 6)
}

export function useFeed(companyId: string, saved: string[] | null) {
  const [companyName, setCompanyName] = useState(demoCompanies.get(companyId)?.shortName)
  const [state, setState] = useState<"loading" | "live" | "demo" | "error">("loading")
  const [reviews, setReviews] = useState<Review[]>([])
  const [busy, setBusy] = useState(false)
  const [moreError, setMoreError] = useState(false)
  const [cursor, setCursor] = useState<string | null>(null)
  // The parent remounts on switching company or entering saved items. Keep stable
  // batches during removals. Hidden or withdrawn posts are rechecked by the API.
  const [ids] = useState(() => saved?.filter(id => /^[a-f0-9-]{36}$/i.test(id)).reverse())
  const [offset, setOffset] = useState(0)
  const request = useCallback(async (after: string | null, start: number, signal?: AbortSignal) => {
    const params = new URLSearchParams({ scope: "community", limit: ids ? "50" : "30", sort: "latest" })
    if (companyId && !demoCompanies.has(companyId)) params.set("companyId", companyId)
    if (after) params.set("cursor", after)
    if (ids?.length) params.set("ids", ids.slice(start, start + 50).join(","))
    const res = await fetch("/api/reviews?" + params, { signal, cache: "no-store" })
    if (res.status === 503 && process.env.NODE_ENV === "development" && !after && !start) return null
    if (!res.ok) throw new Error()
    return res.json() as Promise<Result>
  }, [companyId, ids])

  async function more() {
    setBusy(true)
    setMoreError(false)
    try {
      const data = await request(cursor, offset)
      if (!data) return
      setReviews(current => [...current, ...data.reviews])
      setCursor(ids ? null : data.nextCursor)
      setOffset(offset + 50)
    } catch {
      setMoreError(true)
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    request(null, 0, signal).then(data => {
      if (signal.aborted) return
      if (!data) return setState("demo")
      setReviews(data.reviews)
      setCursor(ids ? null : data.nextCursor)
      setOffset(50)
      setState("live")
    }).catch(() => { if (!signal.aborted) setState("error") })
    if (companyId && !demoCompanies.has(companyId)) {
      fetch("/api/companies/" + encodeURIComponent(companyId), { signal })
        .then(res => res.ok ? res.json() : null)
        .then(data => { if (!signal.aborted && data?.company) setCompanyName(data.company.shortName || data.company.name) })
        .catch(() => {})
    }
    return () => controller.abort()
  }, [companyId, ids, request])

  const entries: Entry[] = state === "demo" ? examples : reviews.map(reviewEntry)
  const savedSet = saved && new Set(saved)
  return {
    state, companyName, busy, moreError,
    entries: entries.filter(entry => (!companyId || companyId === entry.companyId) && (!savedSet || savedSet.has(entry.id))),
    hasMore: Boolean(cursor || (ids && offset < ids.length)),
    more,
  }
}
