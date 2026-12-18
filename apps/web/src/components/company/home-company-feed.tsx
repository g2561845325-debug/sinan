"use client"

import { useState } from "react"
import Link from "next/link"
import { ArrowRight, BookOpenText, MapPin, MessageSquareText, Star } from "lucide-react"
import { useQuery } from "@tanstack/react-query"

import type { DiscoveryCompany } from "@/lib/server/directory/discovery"
import { reportSlug } from "@/lib/report-slugs"
import { CompanyListSkeleton } from "./company-list-skeleton"
import { CompanyLogo } from "./company-logo"
import { companyDisplayScore } from "./company-rating"
import { SaveCompany } from "./save-company"

function DiscoveryCard({ company }: { company: DiscoveryCompany }) {
  const name = company.shortName || company.name
  const slug = reportSlug(name)
  const count = company.reviewCount ?? 0
  const score = company.employeeStars ?? companyDisplayScore(company.directionScore, count)
  const url = "/company/" + company.id
  return (
    <article data-testid="company-feed-item" className="discovery-card group relative flex min-w-0 flex-col rounded-2xl border border-border bg-card px-5 pt-5">
      <div className="flex min-w-0 items-start gap-3.5 pb-5">
        <CompanyLogo name={name} website={company.website} logoUrl={company.logoUrl} large />
        <div className="min-w-0 flex-1 self-center">
          <h3 className="flex items-center gap-2 text-lg leading-snug font-bold">
            <Link className="truncate after:absolute after:inset-0 after:rounded-2xl hover:text-primary" href={url} aria-label={"查看" + name}>{name}</Link>
            {score !== null && <span className="inline-flex items-center gap-1 text-sm font-semibold text-primary"><Star className="size-4 fill-current" />{score.toFixed(1)}</span>}
          </h3>
          <div className="mt-1.5 flex items-center gap-2 text-[13px] text-muted-foreground">
            <span className="truncate">{company.industry}</span>
            <span className="h-3 w-px shrink-0 bg-border" />
            <span className="flex shrink-0 items-center gap-1"><MapPin className="size-3.5" />{company.city}</span>
          </div>
        </div>
        <div className="-mt-2 -mr-3"><SaveCompany id={company.id} name={name} /></div>
      </div>
      <div className="mt-auto flex items-center justify-between gap-2 border-t border-border/80 py-1 text-[13px] font-medium">
        {count ? <Link href={url + "/reviews"} className="relative inline-flex min-h-11 items-center gap-1.5 text-muted-foreground hover:text-primary">
          <MessageSquareText className="size-4" />{count} 条评价
        </Link> : <Link href={url + "/ratings"} className="relative inline-flex min-h-11 items-center gap-1.5 text-muted-foreground hover:text-primary">
          <Star className="size-4" />给公司打分
        </Link>}
        {slug ? <Link href={"/research/" + slug} className="relative inline-flex min-h-11 items-center gap-1.5 font-semibold text-primary-deep hover:underline">
          <BookOpenText className="size-4" />公司研报
        </Link> : <span className="inline-flex items-center gap-1 text-primary-deep">查看详情<ArrowRight className="size-4" /></span>}
      </div>
    </article>
  )
}

export function HomeCompanyFeed({ initial }: { initial: DiscoveryCompany[] | null }) {
  const [recent, setRecent] = useState(false)
  const { data, isPending, error, refetch } = useQuery<DiscoveryCompany[]>({
    queryKey: ["discovery", recent],
    initialData: recent ? undefined : initial ?? undefined,
    queryFn: async ({ signal }) => {
      const response = await fetch("/api/companies/search?view=home&sort=" + (recent ? "recent" : "reviews"), { signal })
      if (!response.ok) throw new Error()
      return (await response.json()).companies
    },
  })

  return <section className="min-w-0" aria-label="发现公司">
    <div className="mb-5 flex items-center justify-between gap-2">
      <div className="flex items-center gap-5 sm:gap-7" role="group" aria-label="切换公司列表">
        {[false, true].map(value => (
          <button key={String(value)} type="button" aria-pressed={recent === value} onClick={() => setRecent(value)}
            className="discovery-tab min-h-11 text-base font-semibold sm:text-xl">{value ? "最新收录" : "推荐公司"}</button>
        ))}
      </div>
      <Link href="/companies" className="inline-flex min-h-11 shrink-0 items-center gap-1.5 text-sm font-semibold text-primary-deep hover:underline">
        全部公司<ArrowRight className="size-4" />
      </Link>
    </div>
    {isPending ? <CompanyListSkeleton /> : error && !data ? (
      <p role="status" className="py-6 text-sm">公司数据暂时不可用，请稍后再试
        <button className="ml-2 min-h-11 text-primary underline" onClick={() => void refetch()}>重试</button>
      </p>
    ) : !data?.length ? <p className="py-6 text-sm text-muted-foreground">首批公司正在审核入库，欢迎稍后再来。</p> :
      <div className="grid gap-4 sm:grid-cols-2">{data.map(company => <DiscoveryCard key={company.id} company={company} />)}</div>}
  </section>
}
