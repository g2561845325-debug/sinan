"use client"

import Link from "next/link"
import { useState } from "react"
import { ArrowLeft, MessageCircle, Send, UserRound } from "lucide-react"

import { CommunityDemoPost } from "@/components/community/community-post"
import type { CommunityInsight } from "@/lib/glassdoor-insights"
import type { ReplyItem } from "@/lib/types"

function countReplies(items: ReplyItem[]): number {
  return items.reduce((total, item) => total + 1 + countReplies(item.replies ?? []), 0)
}

function DemoReply({ reply, nested = false }: { reply: ReplyItem; nested?: boolean }) {
  return <article className={`border-b border-border py-4 ${nested ? "ml-8" : ""}`}>
    <div className="flex items-start gap-3">
      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground" aria-hidden="true"><UserRound className="size-4" /></span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2 text-sm"><strong>{reply.authorLabel}</strong><span className="text-xs text-muted-foreground">· {reply.createdAt}</span></div>
        <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-6">{reply.content}</p>
        {reply.replies?.map((child) => <DemoReply key={child.id} reply={child} nested />)}
      </div>
    </div>
  </article>
}

export function DemoDiscussionDetail({ item, initialReplies }: { item: CommunityInsight; initialReplies: ReplyItem[] }) {
  const [localReplies, setLocalReplies] = useState<ReplyItem[]>([])
  const [draft, setDraft] = useState("")
  const [message, setMessage] = useState("")

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const content = draft.trim()
    if (content.length < 2) return
    setLocalReplies((previous) => [...previous, {
      id: `local-${Date.now()}`, discussionId: item.discussionId,
      authorLabel: "我 · 本地演示", authorRole: "anonymous", content,
      createdAt: "刚刚", usefulCount: 0,
    }])
    setDraft("")
    setMessage("演示回复已添加，仅当前页面可见。")
  }

  return <main className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6 sm:py-8">
    <header className="flex items-center gap-4 border-b border-border pb-4">
      <Link href="/community" aria-label="返回社区" className="grid size-10 shrink-0 place-items-center rounded-full text-foreground transition-colors hover:bg-muted"><ArrowLeft className="size-5" /></Link>
      <div><p className="text-xs text-muted-foreground">社区讨论 · 演示</p><h1 className="text-lg font-semibold">帖子</h1></div>
    </header>
    <div className="-mx-4 sm:mx-0">
      <CommunityDemoPost item={item} expanded replyCount={countReplies(initialReplies) + localReplies.length} />
      <section id="replies" className="scroll-mt-20 px-4 py-5 sm:px-6">
        <h2 className="flex items-center gap-2 text-base font-semibold"><MessageCircle className="size-4" />评论 {countReplies(initialReplies) + localReplies.length}</h2>
        <p className="mt-2 text-xs text-muted-foreground">这是产品演示讨论。下方输入仅在当前页面预览，不会公开发布。</p>
        <form onSubmit={submit} className="mt-4 border-b border-border pb-4">
          <label htmlFor="demo-reply" className="sr-only">写评论</label>
          <textarea id="demo-reply" value={draft} onChange={(event) => { setDraft(event.target.value); setMessage("") }} maxLength={300} rows={2} placeholder="写下你的回复…" className="w-full resize-y rounded-md border border-border bg-background p-3 text-sm outline-none focus-visible:border-primary" />
          <div className="mt-2 flex items-center justify-between"><span role="status" className="text-xs text-muted-foreground">{message || `${draft.length}/300`}</span><button type="submit" disabled={draft.trim().length < 2} className="inline-flex min-h-10 items-center gap-2 rounded-full bg-foreground px-4 text-sm font-semibold text-background disabled:opacity-50"><Send className="size-4" />回复</button></div>
        </form>
        {initialReplies.length === 0 && localReplies.length === 0 ? <p className="py-6 text-sm text-muted-foreground">还没有演示回复。</p> : null}
        <div>{initialReplies.map((reply) => <DemoReply key={reply.id} reply={reply} />)}{localReplies.map((reply) => <DemoReply key={reply.id} reply={reply} />)}</div>
        <Link href={`/company/${item.companyId}/reviews/${item.reviewId}#followups`} className="mt-5 inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline">去原评价参与真实讨论</Link>
      </section>
    </div>
  </main>
}
