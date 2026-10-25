"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { ArrowRight } from "lucide-react"

import { CommunityDemoPost, CommunityReviewPost } from "@/components/community/community-post"
import { WebButton } from "@/components/ui/web-button"
import { WebEmptyState } from "@/components/ui/web-empty-state"
import { curatedCompanyFacts } from "@/lib/curated-companies"
import { getCommunityInsights } from "@/lib/glassdoor-insights"
import { companies, getDiscussionReplies, reviewDiscussions } from "@/lib/mock-data"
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
  const allDiscussions = useMemo(() => getCommunityInsights(companies, reviewDiscussions).map((item) => {
    const count = (replies: ReturnType<typeof getDiscussionReplies>): number => replies.reduce((total, reply) => total + 1 + count(reply.replies ?? []), 0)
    return { ...item, replyCount: count(getDiscussionReplies(item.discussionId)) }
  }), [])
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
          <div className="-mx-4 min-w-0 overflow-hidden bg-card sm:mx-0">
            {liveState === "loading" ? <div role="status" aria-label="正在读取公开评价" className="divide-y divide-border">
              {[0, 1, 2].map((item) => <div key={item} className="flex gap-3 px-4 py-5 sm:px-6"><span className="size-10 shrink-0 animate-pulse rounded-full bg-muted" /><div className="w-full space-y-3"><div className="h-3 w-1/3 animate-pulse rounded bg-muted" /><div className="h-4 w-4/5 animate-pulse rounded bg-muted" /><div className="h-3 w-2/3 animate-pulse rounded bg-muted" /></div></div>)}
            </div> : liveState === "ready" ? <>
              <div className="border-b border-border px-5 py-3 text-sm font-semibold">公开经历</div>
              {visibleReviews.length === 0 ? <WebEmptyState title="暂无公开评价" description="发布第一条经历，让更多人了解真实的工作日常。" action={<WebButton asChild variant="primary" size="sm"><Link href="/submit/review">分享经历</Link></WebButton>} /> : visibleReviews.map((review) => <CommunityReviewPost key={review.id} review={review} company={{ id: review.companyId, name: companyFacts.get(review.companyId)?.name ?? "公司" }} />)}
            </> : <>
            <p className="border-b border-border px-5 py-3 text-xs text-muted-foreground sm:px-6">以下为产品演示讨论，非实时用户发言</p>
            {filtered.length === 0 ? (
              <WebEmptyState title={selectedCompany ? "这家公司还没有公开讨论" : "没有匹配的社区讨论"} description="试试其他行业、城市或讨论类型。" action={<WebButton asChild variant="primary" size="sm"><Link href="/submit/review">分享经历</Link></WebButton>} />
            ) : filtered.map((item) => <CommunityDemoPost key={item.discussionId} item={item} />)}</>}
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
