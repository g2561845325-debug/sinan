"use client"

import Link from "next/link"
import { useState } from "react"
import { BadgeCheck, Bookmark, Link2, MessageCircle, ThumbsUp } from "lucide-react"
import { toast } from "sonner"

import { toggleReviewUsefulData } from "@/lib/data/reviews"
import type { CommunityInsight } from "@/lib/glassdoor-insights"
import type { ReviewListItem } from "@/lib/types"
import { toggleSaved, useSavedDiscussions } from "./saved-discussions"

type CompanyContext = { id: string; name: string }
type Shared = { expanded?: boolean; onTopic?: (topic: string) => void }
type Reply = { authorLabel: string; content: string }

const palettes = [
  ["#d9f3e9", "#44b48b"], ["#ffefd6", "#f4ad57"], ["#eae6ff", "#a99be9"],
  ["#ffdfda", "#f49181"], ["#dbedff", "#75b5ef"],
]

export function CommunityAvatar({ seed }: { seed: string }) {
  const value = Array.from(seed).reduce((n, c) => n + c.charCodeAt(0), 0)
  const [bg, color] = palettes[value % palettes.length]
  return <svg viewBox="0 0 44 44" aria-hidden className="size-10 shrink-0 rounded-full">
    <path fill={bg} d="M0 0h44v44H0z" />
    <g transform={value % 2 ? "rotate(-9 22 22)" : "rotate(8 22 22)"}>
      <path fill={color} d={value % 3 === 0
        ? "M5 45V14Q5 5 15 15Q22 13 29 15Q39 5 39 14V45Z"
        : value % 3 === 1 ? "M5 45V25C5 9 12 7 22 10C35 6 39 15 39 25V45Z"
        : "M4 45Q2 12 22 12T40 45Z"} />
      <g fill="none" stroke="#213b36" strokeWidth="2.4" strokeLinecap="round">
        <path d="M16 23v2m12-2v2M19 29q3 3 6 0" />
        {value % 3 === 2 && <path d="M22 12q-1-5-5-5m5 5q1-6 5-6" />}
      </g>
      <path stroke="white" opacity=".58" strokeWidth="2.6" strokeLinecap="round" d="M11 28h2m18 0h2" />
    </g>
  </svg>
}

async function copyLink(href: string) {
  try {
    await navigator.clipboard.writeText(new URL(href, location.origin).href)
    toast.success("已复制讨论链接")
  } catch {
    toast.error("复制失败，请打开讨论后复制地址栏链接")
  }
}

type PostProps = Shared & {
  id: string; href: string; anchor: string; company: CompanyContext; verified: boolean
  author: string; role?: string | null; date: string; title?: string; content: string
  tags: string[]; kind: string; replies: number; preview?: Reply; count: number
  liked: boolean; voting?: boolean; vote: () => void
}

const action = "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg px-2 text-[13px] font-medium transition-colors hover:bg-muted hover:text-primary aria-pressed:text-primary disabled:opacity-50"

function Post({ id, href, anchor, company, verified, author, role, date, title, content, tags, kind,
  replies, preview, count, liked, voting, vote, expanded, onTopic }: PostProps) {
  const saved = useSavedDiscussions().includes(id)
  const demo = anchor === "#replies"
  const dateLabel = new Date(date).toLocaleDateString("zh-CN", { month: "numeric", day: "numeric" })
  const body = <>
    {title && <h2 className="mb-1.5 text-[17px] leading-7 font-semibold">{title}</h2>}
    <p className={"whitespace-pre-wrap text-[15px] leading-[1.8] text-foreground/95 " + (expanded ? "" : "line-clamp-5")}>{content}</p>
  </>

  return <article id={"discussion-" + id} className={"scroll-mt-24 bg-card px-4 pt-[18px] pb-1.5 [overflow-wrap:anywhere] sm:px-6 sm:pt-5 sm:pb-2 " +
    (expanded ? "border-b border-border" : "rounded-2xl border border-border shadow-[0_2px_5px_#182f2503]")}>
    <header className="flex items-center gap-2.5">
      <CommunityAvatar seed={id} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <strong className="truncate text-sm font-semibold">{author}</strong>
          {verified && <BadgeCheck className="size-4 shrink-0 text-primary" aria-label={demo ? "演示认证" : "在职身份已核验"} />}
          <span className={"shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-medium " +
            (kind === "追问" ? "bg-[#eef3ff] text-[#4163a4]" : "bg-[#eaf6f0] text-[#197354]")}>{kind}</span>
        </div>
        <div className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
          <Link href={demo ? "/community?companyId=" + company.id : "/company/" + company.id} className="truncate hover:text-primary hover:underline">
            {company.name}{verified && "员工"}{role && " · " + role}
          </Link>
          <time className="shrink-0" dateTime={date}>· {dateLabel}</time>
        </div>
      </div>
      <button className={action + " -mr-2 size-10 text-muted-foreground"} onClick={() => toggleSaved(id)}
        aria-label={saved ? "取消收藏" : "收藏到此浏览器"} aria-pressed={saved} title={saved ? "取消收藏" : "收藏到此浏览器"}>
        <Bookmark className="size-[18px]" fill={saved ? "currentColor" : "none"} />
      </button>
    </header>
    <div className="mt-3">
      {expanded ? body : <Link href={href} className="block rounded-md">{body}</Link>}
    </div>
    {tags.length > 0 && <div className="mt-1.5 flex flex-wrap gap-x-4 text-[13px] font-medium text-primary">
      {Array.from(new Set(tags)).map(tag => onTopic
        ? <button key={tag} className="min-h-8 text-left hover:underline" onClick={() => onTopic(tag)}># {tag}</button>
        : <Link key={tag} className="py-1.5 hover:underline" href={"/community?topic=" + encodeURIComponent(tag)}># {tag}</Link>)}
    </div>}
    {preview && !expanded && <Link href={href + anchor} className="mt-2 block rounded-xl bg-[#f5f7f6] px-3.5 py-2.5 text-[13px] leading-[1.7] text-foreground/75 transition-colors hover:bg-[#edf3ef]">
      <span className="line-clamp-2"><strong className="mr-2 font-semibold text-foreground">{preview.authorLabel}</strong>{preview.content}</span>
    </Link>}
    <footer className="mt-3 flex items-center gap-3 border-t border-border/75 pt-1.5 text-muted-foreground sm:gap-5">
      <button disabled={voting} onClick={vote} aria-pressed={liked} className={action + " -ml-2"} title={demo ? "演示互动，仅当前页面可见" : "这条经历有用"}>
        <ThumbsUp className="size-4" fill={liked ? "currentColor" : "none"} />有用 {count || ""}
      </button>
      <Link href={href + anchor} className={action}><MessageCircle className="size-[17px]" />{replies ? "回复 " + replies : "写回复"}</Link>
      <button className={action + " -mr-2 ml-auto"} aria-label="复制讨论链接" title="复制讨论链接" onClick={() => void copyLink(href)}>
        <Link2 className="size-[17px]" /><span className="hidden sm:inline">复制链接</span>
      </button>
    </footer>
  </article>
}

export function CommunityReviewPost({ review, company, ...shared }: Shared & { review: ReviewListItem; company: CompanyContext }) {
  const [liked, setLiked] = useState(Boolean(review.isUsefulByCurrentUser))
  const [likeCount, setLikeCount] = useState(review.usefulCount)
  const [voting, setVoting] = useState(false)

  async function vote() {
    if (voting) return
    setVoting(true)
    try {
      const result = await toggleReviewUsefulData(review.id, !liked)
      if (!result.ok) {
        toast.error(result.authenticationRequired ? "登录后可以标记有用" : result.error)
        return
      }
      setLiked(result.isUsefulByCurrentUser)
      setLikeCount(result.usefulCount)
    } catch {
      toast.error("操作失败，请稍后再试")
    } finally {
      setVoting(false)
    }
  }

  return <Post {...shared} id={review.id} href={"/community/reviews/" + company.id + "/" + review.id}
    anchor="#followups" company={company} author={review.authorLabel || review.publicAuthor?.label || "匿名员工"}
    verified={Boolean(review.publicAuthor?.verifiedForCompany && ["current_employee", "在职员工"].includes(review.employmentStatus ?? ""))}
    role={review.jobTitle} date={review.createdAt} kind="经历" title={review.title} content={review.content ?? review.summary ?? ""}
    tags={review.tags ?? []} replies={review.discussionCount} count={likeCount} liked={liked} voting={voting} vote={vote} />
}

export function CommunityDemoPost({ item, replyCount, preview, ...shared }: Shared & {
  item: CommunityInsight; replyCount?: number; preview?: Reply
}) {
  const [liked, setLiked] = useState(false)
  return <Post {...shared} id={item.discussionId} href={"/community/demo/" + item.discussionId} anchor="#replies"
    company={{ id: item.companyId, name: item.companyName }} author={item.authorLabel} date={item.createdAt}
    verified={item.authorRole === "current_employee" && item.verifiedForCompany}
    kind={item.type === "question" ? "追问" : "补充"} content={item.content} tags={item.tags}
    replies={replyCount ?? item.replyCount} preview={preview} count={item.usefulCount + Number(liked)} liked={liked}
    vote={() => setLiked(!liked)} />
}
