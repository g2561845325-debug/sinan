import { ratingSummary } from "@/lib/server/ratings"
import { SaveCompany } from "@/components/company/save-company"
import { reportSlug } from "@/lib/report-slugs"
import { directorySource } from "@/lib/server/directory"
import Link from "next/link"
import { ArrowUpRight, BadgeCheck, ChevronRight, MapPin, MessagesSquare, Star, ShieldCheck } from "lucide-react"
import { notFound } from "next/navigation"

import { CommunityTimeline } from "@/components/community/timeline"
import { CompanyDiscussion } from "@/components/company/company-discussion"
import { CompanyDecisionInsights } from "@/components/company/company-decision-insights"
import { CompanyEvidenceRail } from "@/components/company/company-evidence-rail"
import { CompanyLogo } from "@/components/company/company-logo"
import { CompanyReviewFeed } from "@/components/company/company-review-feed"
import { CompanyRating, companyDisplayScore } from "@/components/company/company-rating"
import { DepartmentInsights } from "@/components/company/department-insights"
import { PromiseRecords } from "@/components/company/promise-records"
import { SentimentTrend } from "@/components/company/sentiment-trend"
import { ErrorState } from "@/components/common/error-state"
import { WebButton } from "@/components/ui/web-button"
import { WebSurface } from "@/components/ui/web-surface"
import type { CompanyListItem } from "@/lib/types"
import { getDepartmentInsights, type DepartmentInsight } from "@/lib/server/department-insights"
import { getPublicCompanyDetail, getPublicCompanyReviews } from "@/lib/server/public-company-data"
import { mapPublicReview } from "@/lib/review-mappers"
import { getCompanyFactSource } from "@/lib/curated-companies"
import { isDemoCompanyId } from "@/lib/demo-company"

function safeWebsite(value: string | null) {
  if (!value) return null
  try {
    const url = new URL(value)
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null
  } catch {
    return null
  }
}

export default async function CompanyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  let summary: Awaited<ReturnType<typeof ratingSummary>>
  let company: CompanyListItem | null
  let reviewItems: Awaited<ReturnType<typeof getPublicCompanyReviews>>
  let departmentInsights: DepartmentInsight[]

  try {
    ;[company, reviewItems, departmentInsights, summary] = await Promise.all([
      getPublicCompanyDetail(id),
      getPublicCompanyReviews(id),
      getDepartmentInsights(id),
      ratingSummary(id),
    ])
  } catch {
    return <ErrorState title="公司信息加载失败" message="请稍后重试。" />
  }

  if (!company) notFound()
  const mappedReviews = reviewItems.map(mapPublicReview)
  const reviewCount = company.reviewCount ?? 0
  const displayScore = summary?.stars ?? companyDisplayScore(company.directionScore, reviewCount)
  const website = safeWebsite(company.website)
  const school = company.industry.startsWith("教育 / ")
  const source = directorySource(company.id)
  const factSource = source?.[1] ?? getCompanyFactSource(company.id)
  const code = company.aliases?.find(term => /^\d{6}$/.test(term))

  if (company.reviewStatus === "pending_review") {
    return (
      <section className="mx-auto w-full max-w-section px-4 py-10 sm:px-6">
        <WebSurface tone="base" className="p-6" data-testid="company-pending-review-page">
          <p className="text-sm font-medium text-muted-foreground">{company.name}</p>
          <h1 className="mt-2 text-2xl font-semibold text-foreground">该公司信息待审核</h1>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">审核通过后开放评价。</p>
          <div className="mt-5"><WebButton asChild variant="secondary"><Link href="/">返回推荐</Link></WebButton></div>
        </WebSurface>
      </section>
    )
  }

  const report = reportSlug(company.shortName || company.name)
  const discussion = process.env.DATABASE_URL ? <CommunityTimeline embedded company={{ id: company.id, name: company.shortName || company.name, website: company.website, logoUrl: company.logoUrl }} /> : <CompanyDiscussion companyId={company.id} name={company.shortName || company.name}
    preview={process.env.NODE_ENV === "development" && process.env.NEXT_PUBLIC_APP_ENV !== "production" && !process.env.DATABASE_URL} />

  return (
    <section className="min-h-[calc(100vh-160px)] bg-background px-4 pb-12 pt-2 sm:px-8 sm:pt-4">
      <div className="mx-auto w-full max-w-page">
      <nav aria-label="面包屑" className="mb-2 flex items-center gap-1.5 text-sm text-muted-foreground">
        <Link href="/companies" className="inline-flex min-h-11 items-center hover:text-foreground">公司库</Link>
        <ChevronRight className="size-3.5" aria-hidden="true" />
        <span>{company.name}</span>
      </nav>

      <header className="rounded-2xl border border-border bg-card px-4 pt-4 shadow-xs sm:px-7 sm:pt-6">
        <div className="flex flex-col gap-4 pb-4 lg:flex-row lg:items-start lg:justify-between lg:gap-10">
          <div className="flex min-w-0 items-start gap-3 sm:gap-5">
            <CompanyLogo name={company.shortName ?? company.name} website={company.website} logoUrl={company.logoUrl} large />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2"><h1 className="text-2xl font-semibold leading-tight text-foreground sm:text-3xl">{company.name}</h1>{isDemoCompanyId(company.id) ? <span className="border border-border px-2 py-1 text-xs font-medium text-muted-foreground">演示</span> : null}</div>
              <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                <span>{company.industry}</span>
                <span className="inline-flex items-center gap-1"><MapPin className="size-3.5" />{company.city}</span>
                {company.size ? <span>{company.size}</span> : null}
                {company.claimedStatus === "claimed" ? <span className="inline-flex items-center gap-1 text-primary-deep"><BadgeCheck className="size-3.5" />企业已认证</span> : null}
              </p>
              {company.registeredName && company.registeredName !== company.name ? <p className="mt-2 text-sm text-foreground/85">{company.registeredName}</p> : null}
              {code ? <p className="mt-1 text-xs text-muted-foreground">股票代码 {code}</p> : null}
              {company.description ? <p className="mt-2 max-w-2xl text-sm leading-6 text-foreground/80">{company.description}</p> : null}
              {website ? <a href={website} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex min-h-9 items-center gap-1 text-sm font-medium text-primary-deep transition-colors hover:text-foreground hover:underline">{school ? "学校官网" : "公司官网"} <ArrowUpRight className="size-4" aria-hidden="true" /></a> : null}
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-3 border-t border-border pt-4 sm:justify-start sm:gap-4 lg:shrink-0 lg:justify-end lg:border-0 lg:pt-0">
            {displayScore !== null && <div className="w-full sm:w-auto">
              <CompanyRating score={displayScore} prominent />
              <Link href={`/company/${company.id}/reviews`} className="mt-1 block text-sm text-muted-foreground hover:text-foreground hover:underline">{summary?.count ?? reviewCount} 份评分 · {reviewCount.toLocaleString()} 条评价</Link>
            </div>}
            <SaveCompany id={company.id} name={company.name} showLabel />
            <a href={`/company/${company.id}/community`} className="inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-primary hover:underline">
              <MessagesSquare className="size-4" aria-hidden />公司社区
            </a>
            <WebButton asChild variant="primary"><Link href={`/company/${company.id}/ratings`}><Star className="size-4 fill-current" aria-hidden="true" />打分</Link></WebButton>
          </div>
        </div>
        <p className="inline-flex items-center gap-1.5 pb-3 text-xs text-muted-foreground"><ShieldCheck className="size-4 shrink-0" aria-hidden="true" />{isDemoCompanyId(company.id) ? "本地演示数据 · 非真实公司评价" : reviewCount > 0 ? `匿名评价 · 人工审核 · ${company.verifiedIdentityCount ?? 0} 位验证贡献者` : "公司公开资料 · 站内评价独立收集"}</p>
        <nav className="flex gap-5 sm:gap-7 overflow-x-auto border-t border-border" aria-label="公司信息导航">
          {[
            ["概览", `/company/${company.id}`],
            ["社区", `/company/${company.id}/community`],
            ["评价", `/company/${company.id}/reviews`],
            ["评分", `/company/${company.id}/ratings`],
            ...(report ? [["研报", "/research/" + report]] : []),
            ["承诺", `/company/${company.id}/promises`],
          ].map(([label, href]) => (
            <Link key={href} href={href} aria-current={label === "概览" ? "page" : undefined} className={`inline-flex min-h-11 shrink-0 items-center border-b-2 px-1 text-sm font-semibold transition-[border-color,color] duration-200 ${label === "概览" ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:border-foreground/30 hover:text-foreground"}`}>
              {label}
            </Link>
          ))}
        </nav>
      </header>

      {reviewCount > 0 ? <div className="mt-7"><CompanyDecisionInsights company={company} /></div> : null}

      <div className="mt-6 grid gap-8 min-[1200px]:grid-cols-[minmax(0,1fr)_280px]">
        <div className="min-w-0">
          {!reviewCount && <div className="mb-7">{discussion}</div>}
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="text-xl font-semibold">{reviewCount > 0 ? "评价概览" : "员工评价"}</h2>
            <Link href={`/submit/review?companyId=${company.id}`} className="text-sm font-semibold text-primary-deep hover:underline">写评价</Link>
          </div>
          {mappedReviews.length === 0 ? (
            <div className="border-y border-border py-7">
              <h3 className="text-lg font-semibold">暂无评价</h3>
              <p className="mt-2 text-sm text-muted-foreground">目前没有经过审核的站内评价。暂无评分不代表负面评价。</p>
              <Link href={`/submit/review?companyId=${encodeURIComponent(company.id)}`} className="mt-4 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary-deep hover:underline">分享你的经历 <ArrowUpRight className="size-4" aria-hidden="true" /></Link>
            </div>
          ) : <div data-testid="company-review-feed" className="min-w-0"><CompanyReviewFeed companyId={company.id} reviews={mappedReviews} reviewCount={company.reviewCount ?? mappedReviews.length} previewLimit={1} /></div>}
          {reviewCount > 0 && <div className="mt-7">{discussion}</div>}
          <div className="mt-6">
            {reviewCount > 0 ? <><DepartmentInsights insights={departmentInsights} /><PromiseRecords companyId={company.id} /><SentimentTrend companyId={company.id} companyName={company.name} /></> : null}
          </div>
        </div>
        <div className="min-w-0 self-start">
          {reviewCount > 0 && <CompanyEvidenceRail company={company} />}
          <aside className="border-t border-border py-6" aria-label="公司公开资料">
            <h2 className="text-lg font-semibold">公司资料</h2>
            <dl className="mt-4 divide-y divide-border border-y border-border text-sm">
              {[["资料分类", company.industry], ["所在地", company.city], ["英文名", company.englishName], ["规模", company.size], [school && !company.registeredName?.endsWith("公司") ? "学校名称" : "企业名称", company.registeredName]].filter((item): item is string[] => Boolean(item[1])).map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4 py-3"><dt className="shrink-0 text-muted-foreground">{label}</dt><dd className="text-right font-medium text-foreground">{value}</dd></div>
              ))}
            </dl>
            {factSource && factSource !== website ? <a href={factSource} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex min-h-11 items-center gap-1 text-sm font-medium text-primary-deep hover:underline">{source?.[0] ?? "查看资料来源"} <ArrowUpRight className="size-4" aria-hidden="true" /></a> : null}
            <p className="mt-2 text-xs leading-5 text-muted-foreground">公开资料用于识别公司，不参与在场评分。</p>
          </aside>
        </div>
      </div>

      </div>
    </section>
  )
}
