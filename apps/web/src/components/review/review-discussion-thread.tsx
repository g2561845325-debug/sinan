"use client"

import { useCallback, useEffect, useState } from "react"
import { Heart, MessageCircle, Send } from "lucide-react"
import { toast } from "sonner"

import type { PublicReviewDiscussionView } from "@/lib/server/review-discussion-view"

type DiscussionResponse = {
  publicDiscussions: PublicReviewDiscussionView[]
  myDiscussions: PublicReviewDiscussionView[]
  nextCursor: string | null
}

export function ReviewDiscussionThread({ reviewId, companyId }: { reviewId: string; companyId: string }) {
  const [items, setItems] = useState<PublicReviewDiscussionView[]>([])
  const [mine, setMine] = useState<PublicReviewDiscussionView[]>([])
  const [cursor, setCursor] = useState<string | null>(null)
  const [type, setType] = useState<"question" | "supplement">("question")
  const [content, setContent] = useState("")
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState("")
  const [voted, setVoted] = useState<Record<string, boolean>>({})

  const load = useCallback(async (nextCursor?: string) => {
    try {
      const params = new URLSearchParams({ sort: "latest", limit: "20" })
      if (nextCursor) params.set("cursor", nextCursor)
      const response = await fetch(`/api/reviews/${reviewId}/discussions?${params}`, { credentials: "include" })
      if (!response.ok) throw new Error("讨论暂时无法加载")
      const data = await response.json() as DiscussionResponse
      setItems((previous) => nextCursor ? [...previous, ...data.publicDiscussions] : data.publicDiscussions)
      setMine(data.myDiscussions)
      setCursor(data.nextCursor)
      setError("")
    } catch {
      setError("讨论暂时无法加载，请稍后重试。")
    } finally {
      setLoading(false)
    }
  }, [reviewId])

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0)
    return () => window.clearTimeout(timer)
  }, [load])

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (content.trim().length < 5 || submitting) return
    setSubmitting(true)
    try {
      const response = await fetch(`/api/reviews/${reviewId}/discussions`, {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ companyId, type, content: content.trim() }),
      })
      const result = await response.json() as { error?: string; message?: string }
      if (!response.ok) throw new Error(response.status === 401 ? "登录后可以参与讨论" : result.error ?? "提交失败")
      setContent("")
      toast.success(result.message ?? "内容已提交，等待审核")
      await load()
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : "提交失败")
    } finally {
      setSubmitting(false)
    }
  }

  async function toggleUseful(item: PublicReviewDiscussionView) {
    try {
      const response = await fetch(`/api/review-discussions/${item.id}/useful`, {
        method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ useful: !voted[item.id] }),
      })
      const result = await response.json() as { error?: string; usefulCount?: number; isUsefulByCurrentUser?: boolean }
      if (!response.ok) throw new Error(response.status === 401 ? "登录后可以点赞" : result.error ?? "操作失败")
      setVoted((previous) => ({ ...previous, [item.id]: Boolean(result.isUsefulByCurrentUser) }))
      setItems((previous) => previous.map((entry) => entry.id === item.id ? { ...entry, usefulCount: Number(result.usefulCount) } : entry))
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : "操作失败")
    }
  }

  return <section id="followups" className="scroll-mt-24 border-y border-border bg-card px-4 py-6 sm:px-6">
    <h2 className="flex items-center gap-2 text-lg font-semibold"><MessageCircle className="size-5" />讨论与追问</h2>
    <p className="mt-1 text-sm text-muted-foreground">公开讨论经过审核；请勿透露个人身份或精确团队信息。</p>
    <form onSubmit={submit} className="mt-5 border-b border-border pb-5">
      <div className="flex gap-2" role="group" aria-label="发言类型">
        {([ ["question", "追问"], ["supplement", "补充经历"] ] as const).map(([value, label]) => <button key={value} type="button" aria-pressed={type === value} onClick={() => setType(value)} className={`rounded-full border px-3 py-1.5 text-sm ${type === value ? "border-foreground bg-foreground text-background" : "border-border"}`}>{label}</button>)}
      </div>
      <label htmlFor="discussion-content" className="sr-only">讨论内容</label>
      <textarea id="discussion-content" value={content} onChange={(event) => setContent(event.target.value)} minLength={5} maxLength={300} rows={3} placeholder="写下你的问题或补充…" className="mt-3 w-full resize-y rounded-md border border-border bg-background p-3 text-sm outline-none focus-visible:border-primary" />
      <div className="mt-2 flex items-center justify-between gap-3"><span className="text-xs text-muted-foreground">{content.length}/300 · 需登录并审核</span><button type="submit" disabled={submitting || content.trim().length < 5} className="inline-flex min-h-10 items-center gap-2 rounded-full bg-foreground px-4 text-sm font-semibold text-background disabled:opacity-50"><Send className="size-4" />发布</button></div>
    </form>
    {loading ? <p className="py-5 text-sm text-muted-foreground">正在读取讨论…</p> : null}
    {error ? <p role="status" className="py-5 text-sm text-muted-foreground">{error} <button type="button" onClick={() => void load()} className="underline">重试</button></p> : null}
    {!loading && !error && items.length === 0 ? <p className="py-5 text-sm text-muted-foreground">暂无公开讨论，提出第一个问题。</p> : null}
    <div className="divide-y divide-border">{items.map((item) => <article key={item.id} className="py-4">
      <div className="flex items-center gap-2 text-sm"><span className="grid size-8 place-items-center rounded-full bg-muted font-semibold">匿</span><strong>{item.authorLabel || "匿名用户"}</strong><span className="text-muted-foreground">· {item.type === "question" ? "追问" : "补充"} · {new Date(item.createdAt).toLocaleDateString("zh-CN")}</span></div>
      <p className="mt-2 whitespace-pre-wrap break-words pl-10 text-sm leading-6">{item.content ?? "内容已限制展示"}</p>
      <button type="button" onClick={() => void toggleUseful(item)} aria-pressed={Boolean(voted[item.id])} aria-label={`点赞讨论，当前 ${item.usefulCount} 次`} className="ml-10 mt-2 inline-flex min-h-9 items-center gap-1.5 text-sm text-muted-foreground hover:text-primary aria-pressed:text-primary"><Heart className="size-4" fill={voted[item.id] ? "currentColor" : "none"} />{item.usefulCount}</button>
    </article>)}</div>
    {cursor ? <button type="button" onClick={() => void load(cursor)} className="min-h-11 text-sm font-medium text-primary hover:underline">查看更多讨论</button> : null}
    {mine.length ? <div className="border-t border-border pt-4"><h3 className="text-sm font-semibold">我的待审核内容</h3>{mine.map((item) => <p key={item.id} className="mt-2 text-sm text-muted-foreground">{item.content} · {item.status === "pending_review" ? "审核中" : item.status}</p>)}</div> : null}
  </section>
}
