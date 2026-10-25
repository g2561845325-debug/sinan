"use client"

import Link from "next/link"
import { useState } from "react"
import { BadgeCheck, Heart, MessageCircle, UserRound } from "lucide-react"
import { toast } from "sonner"

import { toggleReviewUsefulData } from "@/lib/data/reviews"
import type { CommunityInsight } from "@/lib/glassdoor-insights"
import type { ReviewListItem } from "@/lib/types"

type CompanyContext = { id: string; name: string }

function dateLabel(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString("zh-CN", { month: "numeric", day: "numeric" })
}

function verifiedEmployment(review: ReviewListItem, companyName: string) {
  if (!review.publicAuthor?.verifiedForCompany) return null
  if (["current_employee", "在职员工"].includes(review.employmentStatus ?? "")) return `${companyName}员工`
  return null
}

function PostAvatar({ label }: { label: string }) {
  return <span className="grid size-10 shrink-0 place-items-center rounded-full bg-muted text-sm font-semibold text-foreground" aria-hidden="true">
    {label && label !== "匿名员工" ? label.slice(0, 1) : <UserRound className="size-5 text-muted-foreground" />}
  </span>
}

export function CommunityReviewPost({ review, company, expanded = false }: { review: ReviewListItem; company: CompanyContext; expanded?: boolean }) {
  const [liked, setLiked] = useState(Boolean(review.isUsefulByCurrentUser))
  const [likeCount, setLikeCount] = useState(review.usefulCount)
  const [voting, setVoting] = useState(false)
  const label = review.authorLabel || review.publicAuthor?.label || "匿名员工"
  const credential = verifiedEmployment(review, company.name)
  const href = `/community/reviews/${company.id}/${review.id}`

  async function vote() {
    if (voting) return
    setVoting(true)
    const result = await toggleReviewUsefulData(review.id, !liked)
    setVoting(false)
    if (!result.ok) {
      toast.error(result.authenticationRequired ? "登录后可以点赞" : result.error)
      return
    }
    setLiked(result.isUsefulByCurrentUser)
    setLikeCount(result.usefulCount)
  }

  return <article className="border-b border-border px-4 py-4 transition-colors duration-200 hover:bg-muted/40 sm:px-6">
    <div className="flex items-start gap-3">
      <PostAvatar label={label} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
          <strong className="min-w-0 truncate font-semibold text-foreground">{label}</strong>
          {credential ? <span title="在职公司身份已核验" className="inline-flex items-center gap-1 text-xs font-medium text-[#1d9bf0]"><BadgeCheck className="size-4" aria-hidden="true" />{credential}</span> : null}
          <time className="text-xs text-muted-foreground" dateTime={review.createdAt}>· {dateLabel(review.createdAt)}</time>
        </div>
        <Link href={`/company/${company.id}`} className="mt-0.5 inline-block text-xs text-muted-foreground hover:text-primary hover:underline">{company.name}{review.jobTitle ? ` · ${review.jobTitle}` : ""}</Link>
        <Link href={href} className="mt-2 block rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
          <h2 className="text-base font-semibold leading-6 text-foreground">{review.title}</h2>
          <p className={`mt-1 whitespace-pre-wrap break-words text-[15px] leading-6 text-foreground/90 ${expanded ? "" : "line-clamp-5"}`}>{review.content ?? review.summary ?? ""}</p>
        </Link>
        <div className="mt-3 flex max-w-xs items-center justify-between gap-4 text-sm text-muted-foreground">
          <Link href={`${href}#followups`} className="inline-flex min-h-10 items-center gap-1.5 transition-colors hover:text-primary" aria-label={`查看 ${review.discussionCount} 条讨论`}><MessageCircle className="size-4" />{review.discussionCount}</Link>
          <button type="button" aria-pressed={liked} disabled={voting} onClick={() => void vote()} className="inline-flex min-h-10 items-center gap-1.5 transition-colors hover:text-primary aria-pressed:text-primary disabled:opacity-50" aria-label={`点赞，当前 ${likeCount} 次`}><Heart className="size-4" fill={liked ? "currentColor" : "none"} />{likeCount}</button>
          {!expanded ? <Link href={href} className="inline-flex min-h-10 items-center text-xs font-medium hover:text-primary">查看全文</Link> : null}
        </div>
      </div>
    </div>
  </article>
}

export function CommunityDemoPost({ item, expanded = false, replyCount }: { item: CommunityInsight; expanded?: boolean; replyCount?: number }) {
  const href = `/community/demo/${item.discussionId}`

  return <article id={`discussion-${item.discussionId}`} className="scroll-mt-24 border-b border-border px-4 py-4 transition-colors duration-200 hover:bg-muted/40 sm:px-6">
    <div className="flex items-start gap-3">
      <PostAvatar label={item.authorLabel} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
          <strong className="min-w-0 truncate font-semibold text-foreground">{item.authorLabel}</strong>
          {item.authorRole === "current_employee" && item.verifiedForCompany ? <span title="演示认证样式，非真实身份核验" className="inline-flex items-center gap-1 text-xs font-medium text-[#1d9bf0]"><BadgeCheck className="size-4" aria-hidden="true" />{item.companyName}员工</span> : null}
          <time className="text-xs text-muted-foreground" dateTime={item.createdAt}>· {dateLabel(item.createdAt)}</time>
        </div>
        {expanded ? <p className="mt-2 whitespace-pre-wrap break-words text-[15px] leading-6 text-foreground/90">{item.content}</p> : <Link href={href} className="mt-2 block rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"><p className="line-clamp-5 whitespace-pre-wrap break-words text-[15px] leading-6 text-foreground/90">{item.content}</p></Link>}
        {item.tags.length ? <p className="mt-2 text-xs text-primary">{item.tags.slice(0, 3).map((tag) => `#${tag}`).join("  ")}</p> : null}
        <div className="mt-3 flex max-w-xs items-center justify-between gap-4 text-sm text-muted-foreground">
          <Link href={`${href}#replies`} className="inline-flex min-h-10 items-center gap-1.5 transition-colors hover:text-primary" aria-label={`查看 ${replyCount ?? item.replyCount} 条评论`}><MessageCircle className="size-4" />{replyCount ?? item.replyCount}</Link>
          <span className="inline-flex min-h-10 items-center gap-1.5" aria-label={`演示有用数 ${item.usefulCount}`}><Heart className="size-4" />{item.usefulCount}</span>
          {!expanded ? <Link href={href} className="inline-flex min-h-10 items-center text-xs font-medium hover:text-primary">查看讨论</Link> : null}
        </div>
      </div>
    </div>
  </article>
}
