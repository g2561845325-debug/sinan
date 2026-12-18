"use client"

import Link from "next/link"
import { useState } from "react"
import { ArrowLeft, MessageCircle, Send } from "lucide-react"

import { CommunityAvatar, CommunityDemoPost } from "@/components/community/community-post"
import type { CommunityInsight } from "@/lib/glassdoor-insights"
import type { ReplyItem } from "@/lib/types"

function countReplies(items: ReplyItem[]): number {
  return items.reduce((total, item) => total + 1 + countReplies(item.replies ?? []), 0)
}

function DemoReply({ reply, nested = false }: { reply: ReplyItem; nested?: boolean }) {
  return <article className={`border-b border-border py-4 ${nested ? "mt-3 rounded-xl border-none bg-[#f5f7f6] px-3 py-3" : "last:border-b-0"}`}>
    <div className="flex items-start gap-3">
      <span className="shrink-0 [&>svg]:size-8"><CommunityAvatar seed={reply.id} /></span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2 text-sm"><strong>{reply.authorLabel}</strong><span className="text-xs text-muted-foreground">· {reply.createdAt}</span></div>
        <p className="mt-1 whitespace-pre-wrap text-sm leading-6 [overflow-wrap:anywhere]">{reply.content}</p>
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

  return <main className="min-h-screen bg-[#f5f7f6] px-3 py-5 sm:px-6 sm:py-8">
    <header className="mx-auto flex max-w-3xl items-center gap-2 pb-4">
      <Link href="/community" aria-label="返回社区" className="grid size-10 shrink-0 place-items-center rounded-full text-foreground transition-colors hover:bg-muted"><ArrowLeft className="size-5" /></Link>
      <div><p className="text-xs text-muted-foreground">社区讨论 · 演示</p><h1 className="text-lg font-semibold">讨论详情</h1></div>
    </header>
    <div className="mx-auto max-w-3xl rounded-2xl border border-border bg-card [&>article]:rounded-t-2xl">
      <CommunityDemoPost item={item} expanded replyCount={countReplies(initialReplies) + localReplies.length} />
      <section id="replies" className="scroll-mt-20 px-4 py-5 sm:px-6">
        <h2 className="flex items-center gap-2 text-base font-semibold"><MessageCircle className="size-4" />评论 {countReplies(initialReplies) + localReplies.length}</h2>
        <p className="mt-2 text-xs text-muted-foreground">演示回复仅当前页面可见，不会公开发布。</p>
        <form onSubmit={submit} className="mt-4 border-b border-border pb-4">
          <label htmlFor="demo-reply" className="sr-only">写评论</label>
          <textarea id="demo-reply" value={draft} onChange={(event) => { setDraft(event.target.value); setMessage("") }} maxLength={300} rows={2} placeholder="写下你的回复…" className="w-full resize-y rounded-xl border border-border bg-[#fafbfa] p-3 text-base outline-none placeholder:text-sm focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/10 sm:text-sm" />
          <div className="mt-2 flex items-center justify-between"><span role="status" className="text-xs text-muted-foreground">{message || `${draft.length}/300`}</span><button type="submit" disabled={draft.trim().length < 2} className="inline-flex min-h-10 items-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-white disabled:opacity-50"><Send className="size-4" />回复</button></div>
        </form>
        {initialReplies.length === 0 && localReplies.length === 0 ? <p className="py-6 text-sm text-muted-foreground">还没有演示回复。</p> : null}
        <div>{initialReplies.map((reply) => <DemoReply key={reply.id} reply={reply} />)}{localReplies.map((reply) => <DemoReply key={reply.id} reply={reply} />)}</div>
        <Link href={`/company/${item.companyId}/reviews/${item.reviewId}#followups`} className="mt-5 inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline">查看原评价和演示讨论</Link>
      </section>
    </div>
  </main>
}
