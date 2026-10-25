"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { ArrowRight, Heart, MessageCircle, ThumbsUp } from "lucide-react"
import { toast } from "sonner"

import { CompanyLogo } from "@/components/company/company-logo"
import { WebButton } from "@/components/ui/web-button"
import { WebEmptyState } from "@/components/ui/web-empty-state"
import { curatedCompanyFacts } from "@/lib/curated-companies"
import { toggleReviewUsefulData } from "@/lib/data/reviews"
import { getCommunityInsights } from "@/lib/glassdoor-insights"
import { companies, reviewDiscussions } from "@/lib/mock-data"
import type { ReviewListItem } from "@/lib/types"

type SortKey = "useful" | "company"

const companyFacts = new Map<string, { name: string; industry: string; city: string; website?: string | null }>([
  ...curatedCompanyFacts.map((company) => [company.id, company] as const),
  ...companies.map((company) => [company.id, company] as const),
])

export default function CommunityPage() {
  const searchParams = useSearchParams()
  const selectedCompanyId = searchParams.get("companyId") ?? ""
  const [industry, setIndustry] = useState("all")
  const [city, setCity] = useState("all")
  const [type, setType] = useState<"all" | "question" | "supplement">("all")
  const [sort, setSort] = useState<SortKey>("useful")
  const [liveReviews, setLiveReviews] = useState<ReviewListItem[]>([])
  const [liveState, setLiveState] = useState<"loading" | "ready" | "unavailable">("loading")
  const [votingId, setVotingId] = useState<string | null>(null)
  const allDiscussions = useMemo(() => getCommunityInsights(companies, reviewDiscussions), [])
  const industries = useMemo(() => Array.from(new Set(Array.from(companyFacts.values(), (company) => company.industry))).sort(), [])
  const cities = useMemo(() => Array.from(new Set(Array.from(companyFacts.values(), (company) => company.city))).sort(), [])
  const selectedCompany = companyFacts.get(selectedCompanyId)

  useEffect(() => {
    let active = true
    fetch("/api/reviews?sort=latest&limit=30", { credentials: "include" })
      .then(async (response) => {
        if (!response.ok) throw new Error("unavailable")
        return response.json() as Promise<{ reviews: ReviewListItem[] }>
      })
      .then((data) => { if (active) { setLiveReviews(data.reviews); setLiveState("ready") } })
      .catch(() => { if (active) setLiveState("unavailable") })
    return () => { active = false }
  }, [])

  const visibleReviews = useMemo(() => liveReviews.filter((review) => {
    const company = companyFacts.get(review.companyId)
    return (!selectedCompanyId || review.companyId === selectedCompanyId)
      && (industry === "all" || company?.industry === industry)
      && (city === "all" || company?.city === city)
  }).sort((a, b) => sort === "useful" ? b.usefulCount - a.usefulCount : a.companyId.localeCompare(b.companyId)), [liveReviews, selectedCompanyId, industry, city, sort])

  async function vote(review: ReviewListItem) {
    if (votingId) return
    setVotingId(review.id)
    const result = await toggleReviewUsefulData(review.id, !review.isUsefulByCurrentUser)
    setVotingId(null)
    if (!result.ok) {
      toast.error(result.authenticationRequired ? "登录后可以点赞" : result.error)
      return
    }
    setLiveReviews((previous) => previous.map((item) => item.id === review.id ? {
      ...item, usefulCount: result.usefulCount, isUsefulByCurrentUser: result.isUsefulByCurrentUser,
    } : item))
  }

  const filtered = useMemo(() => {
    const companyById = new Map(companies.map((company) => [company.id, company]))
    const matched = allDiscussions.filter((item) => {
      const company = companyById.get(item.companyId)
      return (!selectedCompanyId || item.companyId === selectedCompanyId)
        && (industry === "all" || company?.industry === industry)
        && (city === "all" || company?.city === city)
        && (type === "all" || item.type === type)
    })
    matched.sort((a, b) => sort === "useful"
      ? b.usefulCount - a.usefulCount
      : a.companyName.localeCompare(b.companyName, "zh"))
    return matched
  }, [allDiscussions, selectedCompanyId, industry, city, type, sort])

  return (
    <section className="min-h-[calc(100vh-160px)] bg-background px-4 py-6 sm:px-8 sm:py-9">
      <div className="mx-auto w-full max-w-5xl">
        <header className="mb-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-2 text-xs font-semibold text-[#197354]">在场讨论</p>
            <h1 className="text-2xl font-semibold text-foreground sm:text-3xl">社区</h1>
            <p className="mt-2 text-sm text-muted-foreground">围绕工作经历，继续提问和补充。</p>
          </div>
          <WebButton asChild variant="primary" size="sm"><Link href="/submit/review">分享经历</Link></WebButton>
        </header>

        {liveState === "unavailable" ? <div className="mb-3 flex gap-6 border-b border-border" role="group" aria-label="讨论类型">
            {([ ["all", "全部"], ["question", "追问"], ["supplement", "补充"] ] as const).map(([value, label]) => (
              <button key={value} type="button" aria-pressed={type === value} onClick={() => setType(value)} className={`min-h-10 border-b-2 px-1 text-sm font-medium transition-[border-color,color] duration-200 ${type === value ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:border-foreground/30 hover:text-foreground"}`}>{label}</button>
            ))}
        </div> : null}
        <div className="flex min-w-0 items-center gap-2 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" aria-label="社区筛选">
          <select aria-label="行业" value={industry} onChange={(event) => setIndustry(event.target.value)} className="min-h-10 max-w-36 shrink-0 rounded-md border border-border bg-card px-3 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-ring">
            <option value="all">全部行业</option>
            {industries.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
          <select aria-label="城市" value={city} onChange={(event) => setCity(event.target.value)} className="min-h-10 max-w-36 shrink-0 rounded-md border border-border bg-card px-3 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-ring">
            <option value="all">全部城市</option>
            {cities.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
          <select aria-label="排序" value={sort} onChange={(event) => setSort(event.target.value as SortKey)} className="min-h-10 shrink-0 rounded-md border border-border bg-card px-3 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-ring">
            <option value="useful">有用数高</option>
            <option value="company">公司名 A-Z</option>
          </select>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">{liveState === "ready" ? `匹配 ${visibleReviews.length} 条公开评价` : liveState === "loading" ? "正在读取公开评价…" : "公开评价暂不可用，下方为演示内容"}</p>

        {selectedCompany ? <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-b border-border py-3 text-sm"><span>正在看 <strong>{selectedCompany.name}</strong> 的讨论</span><Link href="/community" className="font-medium text-[#197354] hover:underline">查看全部讨论</Link></div> : null}

        <div className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,1fr)_240px]">
          <div className="min-w-0 overflow-hidden border-x border-border bg-card">
            {liveState === "loading" ? <div role="status" aria-label="正在读取公开评价" className="divide-y divide-border">
              {[0, 1, 2].map((item) => <div key={item} className="flex gap-3 px-4 py-5 sm:px-6"><span className="size-10 shrink-0 animate-pulse rounded-full bg-muted" /><div className="w-full space-y-3"><div className="h-3 w-1/3 animate-pulse rounded bg-muted" /><div className="h-4 w-4/5 animate-pulse rounded bg-muted" /><div className="h-3 w-2/3 animate-pulse rounded bg-muted" /></div></div>)}
            </div> : liveState === "ready" ? <>
              <div className="border-b border-border px-5 py-3 text-sm font-semibold">公开经历</div>
              {visibleReviews.length === 0 ? <WebEmptyState title="暂无公开评价" description="发布第一条经历，让更多人了解真实的工作日常。" action={<WebButton asChild variant="primary" size="sm"><Link href="/submit/review">分享经历</Link></WebButton>} /> : visibleReviews.map((review) => {
                const company = companyFacts.get(review.companyId)
                const detailHref = `/company/${review.companyId}/reviews/${review.id}`
                return <article key={review.id} className="border-b border-border px-4 py-5 transition-colors duration-200 hover:bg-muted/45 sm:px-6">
                  <div className="flex items-start gap-3">
                    <CompanyLogo name={company?.name ?? "公司"} website={company?.website} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline gap-x-2 text-sm"><strong className="text-foreground">匿名员工</strong><span className="text-muted-foreground">· {review.jobTitle || review.employmentStatus || "工作经历"} · {new Date(review.createdAt).toLocaleDateString("zh-CN")}</span></div>
                      <Link href={`/company/${review.companyId}`} className="mt-0.5 inline-block text-xs text-primary hover:underline">{company?.name ?? "查看公司"}</Link>
                      <Link href={detailHref} className="mt-3 block"><h2 className="text-base font-semibold leading-6">{review.title}</h2><p className="mt-1 line-clamp-5 whitespace-pre-wrap break-words text-sm leading-6 text-foreground/85">{review.content ?? review.summary}</p></Link>
                      <div className="mt-4 flex max-w-sm items-center justify-between gap-4 text-sm text-muted-foreground">
                        <Link href={`${detailHref}#followups`} className="inline-flex min-h-10 items-center gap-1.5 hover:text-primary" aria-label={`查看 ${review.discussionCount} 条讨论`}><MessageCircle className="size-4" />{review.discussionCount}</Link>
                        <button type="button" aria-pressed={Boolean(review.isUsefulByCurrentUser)} disabled={votingId === review.id} onClick={() => void vote(review)} className="inline-flex min-h-10 items-center gap-1.5 hover:text-primary aria-pressed:text-primary" aria-label={`点赞，当前 ${review.usefulCount} 次`}><Heart className="size-4" fill={review.isUsefulByCurrentUser ? "currentColor" : "none"} />{review.usefulCount}</button>
                        <Link href={detailHref} className="min-h-10 content-center hover:text-primary">查看讨论 <ArrowRight className="inline size-4" /></Link>
                      </div>
                    </div>
                  </div>
                </article>
              })}
            </> : <>
            <p className="border-b border-border px-5 py-3 text-xs text-muted-foreground sm:px-6">以下为产品演示讨论，非实时用户发言</p>
            {filtered.length === 0 ? (
              <WebEmptyState title={selectedCompany ? "这家公司还没有公开讨论" : "没有匹配的社区讨论"} description="试试其他行业、城市或讨论类型。" action={<WebButton asChild variant="primary" size="sm"><Link href="/submit/review">分享经历</Link></WebButton>} />
            ) : filtered.map((item) => (
              <article key={item.discussionId} id={`discussion-${item.discussionId}`} className="scroll-mt-24 border-b border-border px-4 py-5 transition-colors duration-200 last:border-b-0 hover:bg-muted/45 sm:px-6">
                <div className="flex items-start gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#edf4f0] text-sm font-semibold text-[#197354]" aria-hidden="true">{item.authorLabel.slice(0, 1)}</span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 text-sm"><strong className="text-foreground">{item.authorLabel}</strong><span className="text-muted-foreground">· {item.type === "question" ? "追问" : "补充"}</span></div>
                    <Link href={`/company/${item.companyId}`} className="mt-0.5 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-[#197354] hover:underline">{item.companyName}<ArrowRight className="size-3" aria-hidden="true" /></Link>
                  </div>
                </div>
                <p className="mt-3 whitespace-pre-wrap text-base leading-7 text-foreground">{item.content}</p>
                {item.tags.length ? <p className="mt-2 text-sm text-[#197354]">{item.tags.slice(0, 3).map((tag) => `#${tag}`).join("  ")}</p> : null}
                <div className="mt-4 flex items-center gap-6 border-t border-border pt-3 text-sm text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5"><ThumbsUp className="size-4" aria-hidden="true" />{item.usefulCount} 有用</span>
                  <Link href={`/company/${item.companyId}/reviews`} className="inline-flex items-center gap-1.5 hover:text-foreground hover:underline"><MessageCircle className="size-4" aria-hidden="true" />查看评价</Link>
                </div>
              </article>
            ))}</>}
          </div>
          <aside className="hidden self-start lg:block" aria-label="探索更多">
            <h2 className="text-base font-semibold">探索更多</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">从公司资料和员工评价开始，找到与你相关的讨论。</p>
            <Link href="/companies" className="mt-4 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-[#197354] hover:underline">浏览公司<ArrowRight className="size-4" aria-hidden="true" /></Link>
          </aside>
        </div>
      </div>
    </section>
  )
}
