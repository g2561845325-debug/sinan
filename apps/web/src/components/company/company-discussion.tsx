"use client"

import Link from "next/link"
import { useRef, useState } from "react"
import { BadgeCheck, ChevronDown, ChevronUp, MessageCircle, MessagesSquare, RefreshCw, Send, ShieldCheck } from "lucide-react"
import { CommunityAvatar } from "@/components/community/community-post"
import { useAuth } from "@/lib/auth-context"
import { withNext } from "@/lib/navigation"
import { commentError, type CommentOrder, type CompanyComment } from "@/lib/company-comments"
import { useCommentAction, useComments, type Board } from "./use-company-comments"

type Props = { companyId: string; name: string; preview: boolean }

const prompts = [
  ["工作节奏", "大家平时几点下班？忙的时候一般持续多久？"],
  ["新人入职", "刚入职的第一个月，有哪些值得提前了解的事？"],
  ["团队氛围", "大家遇到问题时，团队里一般怎么沟通和解决？"],
]

function Composer({ board, parent, close, posted, suggest }: {
  board: Board; parent?: CompanyComment; close?: () => void; posted: () => void; suggest?: boolean
}) {
  const [draft, setDraft] = useState("")
  const input = useRef<HTMLTextAreaElement>(null)
  const { apply, busy } = useCommentAction(board)
  const allowed = board.preview || board.viewer
  const error = commentError(draft)
  const hint = draft.trim() && error
  const back = "/company/" + encodeURIComponent(board.companyId) + "#discussion"
  const placeholder = parent ? "回复 " + parent.label + "…" : "分享工作日常，或问问在这里工作的人…"

  return <form onSubmit={async event => {
    event.preventDefault()
    if (!allowed || error || busy) return
    if (await apply({ content: draft.trim(), parentId: parent?.id ?? null })) {
      setDraft("")
      posted()
    }
  }}>
    <div className="rounded-2xl border border-[#dce5e0] bg-[#f8faf9] p-3.5 transition-colors focus-within:border-primary focus-within:bg-card focus-within:ring-2 focus-within:ring-primary/10">
      <textarea ref={input} aria-label={parent ? "写回复" : "发表公司讨论"} rows={parent ? 2 : 3}
        placeholder={allowed ? placeholder : "登录后可以匿名参与讨论"} value={draft} maxLength={300} readOnly={!allowed || busy}
        onChange={event => setDraft(event.target.value)}
        className="block w-full resize-y bg-transparent text-base leading-6 outline-none placeholder:text-sm placeholder:text-muted-foreground sm:text-[15px]" />
      {hint && <p role="status" className="mt-1 text-xs text-amber-800">{hint}</p>}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-xs font-medium text-primary">
          <ShieldCheck className="size-4" />匿名发言
        </span>
        <div className="ml-auto flex items-center gap-2.5">
          {close && <button type="button" disabled={busy} onClick={close} className="min-h-9 text-xs text-muted-foreground hover:text-foreground">取消</button>}
          {!allowed ? <Link href={withNext("/login", back)} className="inline-flex min-h-9 items-center rounded-full bg-primary px-4 text-sm font-medium text-white">登录参与</Link> : <>
            <span className="text-xs text-muted-foreground tabular-nums">{draft.length}/300</span>
            <button disabled={!!error || busy} type="submit" className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-primary px-4 text-sm font-semibold text-white transition-colors hover:bg-[#106844] disabled:bg-[#dceee5] disabled:text-[#527765]">
              <Send className="size-3.5" />{busy ? "提交中" : parent ? "回复" : "发布"}
            </button>
          </>}
        </div>
      </div>
    </div>
    {allowed && suggest && !draft && <div className="mt-3 flex flex-wrap items-center gap-2">
      <span className="mr-1 text-xs text-muted-foreground">聊聊</span>
      {prompts.map(([name, text]) => <button key={name} type="button" onClick={() => {
        setDraft(text)
        input.current?.focus()
      }} className="min-h-8 rounded-full border border-border px-3 text-xs text-foreground/80 transition-colors hover:border-primary hover:text-primary">{name}</button>)}
    </div>}
  </form>
}

function Withdraw({ board, item }: { board: Board; item: CompanyComment }) {
  const [confirming, setConfirming] = useState(false)
  const { apply, busy } = useCommentAction(board)
  if (!confirming) return <button className="min-h-9 text-xs text-muted-foreground hover:text-foreground" onClick={() => setConfirming(true)}>撤回</button>
  return <div className="flex flex-wrap items-center gap-3 text-xs">
    <span className="text-muted-foreground">{item.replyCount ? "撤回后整条讨论将隐藏" : "确定撤回吗？"}</span>
    <button disabled={busy} className="min-h-9" onClick={() => setConfirming(false)}>取消</button>
    <button disabled={busy} className="min-h-9 text-destructive" onClick={() => void apply({ id: item.id })}>确认撤回</button>
  </div>
}

function Comment({ board, item }: { board: Board; item: CompanyComment }) {
  const [respond, setRespond] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const nested = !!item.parentId
  const date = new Date(item.createdAt)
  const canReply = !nested && !item.pending
  return <article className="min-w-0 py-4 first:pt-3 last:pb-0">
    <header className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <span className={nested ? "[&>svg]:size-7" : "[&>svg]:size-9"}><CommunityAvatar seed={item.label} /></span>
      <strong className="text-[13px] font-semibold">{item.label}{item.mine && " · 我"}</strong>
      {item.verified && <span className="flex items-center gap-1 text-xs text-primary"><BadgeCheck className="size-4" />该公司已认证</span>}
      {item.pending && <span className="rounded-md bg-amber-50 px-2 py-1 text-xs text-amber-800">待审核</span>}
      <time className="ml-auto text-xs text-muted-foreground" dateTime={item.createdAt} title={date.toLocaleString("zh-CN")}>
        {date.toLocaleString("zh-CN", { year: date.getFullYear() === new Date().getFullYear() ? undefined : "numeric", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })}
      </time>
    </header>
    <div className={nested ? "pl-9" : "sm:pl-11"}>
      <p className="mt-2 whitespace-pre-wrap text-[15px] leading-7 [overflow-wrap:anywhere]">{item.content}</p>
      <div className="mt-1 flex flex-wrap items-center gap-x-4 text-[13px] text-muted-foreground">
        {canReply && <button aria-expanded={respond} className="flex min-h-10 items-center gap-1.5 hover:text-primary" onClick={() => setRespond(!respond)}>
          <MessageCircle className="size-4" />{respond ? "收起输入框" : "回复"}
        </button>}
        {canReply && item.replyCount > 0 && <button className="flex min-h-10 items-center gap-1 text-primary" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          {expanded ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}{expanded ? "收起" : "展开"} {item.replyCount} 条回复
        </button>}
        {item.mine && <Withdraw board={board} item={item} />}
      </div>
      {respond && canReply && <div className="my-2"><Composer board={board} parent={item} close={() => setRespond(false)}
        posted={() => { setRespond(false); setExpanded(true) }} /></div>}
      {expanded && canReply && item.replyCount > 0 && <div className="mt-2 rounded-xl bg-[#f6f8f7] px-3 pb-2 sm:px-4">
        <Replies board={board} parentId={item.id} />
      </div>}
    </div>
  </article>
}

type Feed = ReturnType<typeof useComments>

function List({ board, feed }: { board: Board; feed: Feed }) {
  return <>
    {feed.isPending && <p role="status" className="py-6 text-center text-sm text-muted-foreground">正在读取讨论…</p>}
    <div className="divide-y divide-border">{feed.items.map(item => <Comment board={board} key={item.id} item={item} />)}</div>
    {feed.isError ? <button className="mt-3 min-h-10 text-sm text-primary" onClick={() => void feed.refetch()}>暂时无法读取，点击重试</button>
      : feed.hasNextPage && <button className="mx-auto mt-3 flex min-h-10 items-center gap-1 text-sm text-primary" disabled={feed.isFetchingNextPage}
        onClick={() => void feed.fetchNextPage()}>{feed.isFetchingNextPage ? "加载中…" : "加载更多"}<ChevronDown className="size-4" /></button>}
  </>
}

function Replies({ board, parentId }: { board: Board; parentId: string }) {
  const feed = useComments(board, parentId, "latest")
  return <List feed={feed} board={board} />
}

function DiscussionBody({ board, name }: { board: Board; name: string }) {
  const [order, setOrder] = useState<CommentOrder>("latest")
  const feed = useComments(board, null, order)
  return <>
    <header className="mb-4 flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 id="discussion-title" className="flex items-center gap-2 text-lg font-semibold">
          <MessagesSquare className="size-5 text-primary" />公司讨论
          {feed.count > 0 && <span className="rounded-full bg-[#eaf6f0] px-2 py-0.5 text-xs font-semibold text-primary">{feed.count}</span>}
        </h2>
        <p className="mt-1.5 text-sm leading-6 text-muted-foreground">在{name}工作，是怎样的体验？</p>
      </div>
      <button aria-label="刷新讨论" disabled={feed.isFetching} onClick={() => void feed.refetch()}
        className="-mr-1.5 grid size-9 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-primary">
        <RefreshCw className={"size-4 " + (feed.isFetching ? "motion-safe:animate-spin" : "")} />
      </button>
    </header>
    <Composer board={board} suggest={!feed.count} posted={() => setOrder("latest")} />
    <p className="mt-2.5 text-xs leading-5 text-muted-foreground">{board.preview
      ? "本地预览 · 发言仅保留在当前标签页，不会公开发布。"
      : "审核通过后公开展示，不计入公司评分。请勿透露个人身份或联系方式。"}</p>
    {feed.count > 0 && <div className="mt-4 flex gap-5 border-y border-border" role="group" aria-label="讨论排序">
      {([["latest", "最新"], ["replies", "回复最多"]] as const).map(([value, label]) =>
        <button key={value} aria-pressed={order === value} onClick={() => setOrder(value)}
          className="min-h-11 border-b-2 border-transparent text-sm text-muted-foreground aria-pressed:border-primary aria-pressed:font-semibold aria-pressed:text-foreground">{label}</button>)}
    </div>}
    <List board={board} feed={feed} />
    {feed.isSuccess && !feed.count && <p className="mt-4 border-t border-border pt-4 text-center text-sm text-muted-foreground">还没有讨论，来开个头吧。</p>}
  </>
}

export function CompanyDiscussion({ companyId, name, preview }: Props) {
  const { user, loading } = useAuth()
  return <section id="discussion" aria-labelledby="discussion-title"
    className="scroll-mt-20 rounded-2xl border border-border bg-card p-4 shadow-[0_2px_12px_#153d2606] sm:p-6">
    {loading && !preview ? <p role="status">正在加载讨论区…</p>
      : <DiscussionBody key={companyId + (user?.id ?? "")} board={{ companyId, preview, viewer: user?.id }} name={name} />}
  </section>
}
