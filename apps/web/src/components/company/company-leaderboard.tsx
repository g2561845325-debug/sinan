"use client"

import { useRef, useState } from "react"
import Link from "next/link"
import { ArrowRight, ChevronDown, Star } from "lucide-react"

import { CompanyLogo } from "@/components/company/company-logo"
import type { CompanyLeaderboardData } from "@/lib/server/company-leaders"

type Period = "year" | "month"

const medals = [
  "bg-amber-100 text-amber-900 dark:bg-amber-400/15 dark:text-amber-300",
  "bg-slate-100 text-slate-700 dark:bg-slate-300/15 dark:text-slate-200",
  "bg-orange-100 text-orange-900 dark:bg-orange-400/15 dark:text-orange-300",
]

export function CompanyLeaderboard({ year, month, featured }: CompanyLeaderboardData) {
  const [period, setPeriod] = useState<Period>("year")
  const [limit, setLimit] = useState(5)
  const section = useRef<HTMLElement>(null)
  const selected = period === "year" ? year : month
  const ranked = selected.leaders.length > 0
  const companies = ranked ? selected.leaders : featured
  // On wide screens the first five rows hold ten companies.
  const visible = companies.slice(0, Math.max(10, limit))
  const count = companies.length
  const expanded = limit > 5
  const nextLabel = (number: number) => ranked ? `查看前 ${number} 名` : "查看更多公司"

  return (
    <section ref={section} className="mt-2 scroll-mt-16 rounded-2xl border border-border bg-card px-3.5 sm:px-5 lg:mt-6" aria-labelledby="company-leaders-heading">
      <div className="flex items-center justify-between gap-2 border-b border-border py-3.5 sm:py-4">
        <div aria-live="polite">
          <h2 id="company-leaders-heading" className="text-lg font-bold leading-snug text-foreground max-[365px]:text-base sm:text-xl">
            {period === "year" ? "年度" : "本月"}公司评分榜
          </h2>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
            {selected.label}
            {ranked && process.env.NEXT_PUBLIC_DEMO_RATINGS === "true" && <span>示例数据</span>}
          </p>
        </div>
        <div className="flex shrink-0 rounded-full bg-muted p-0.5" role="group" aria-label="榜单周期">
          {(["year", "month"] as const).map(value => (
            <button key={value} type="button" aria-pressed={period === value}
              onClick={() => {
                if (value !== period) { setPeriod(value); setLimit(5) }
              }}
              className="min-h-11 min-w-11 rounded-full px-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground aria-pressed:bg-foreground aria-pressed:text-background max-[365px]:px-2 sm:px-5">
              {value === "year" ? "年度" : "本月"}
            </button>
          ))}
        </div>
      </div>
      {!ranked && <p className="pt-3 text-sm leading-6 text-muted-foreground">
        暂无达到 3 人打分的公司。{count ? "可以先看看这些公司。" : ""}
      </p>}
      {count ? (
        <ol id="company-leaders-list" aria-label={ranked ? "公司评分排行" : "更多公司"}
          className="grid grid-cols-1 lg:grid-cols-2 lg:gap-x-10">
          {visible.map((company, index) => (
            <li key={company.id} className={`min-w-0 border-b border-border/75 ${index >= limit ? "hidden lg:block" : ""}`}>
              <Link href={`/company/${company.id}`}
                className="group -mx-1 flex min-h-16 items-center gap-2.5 rounded-lg px-1 py-2 transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring sm:gap-3 sm:py-3">
                {ranked && <span className={`grid size-5 shrink-0 place-items-center rounded-full text-xs font-semibold tabular-nums ${medals[index] ?? "text-muted-foreground"}`}>
                  {index + 1}
                </span>}
                <CompanyLogo company={company} className="size-9 shrink-0 p-1 sm:size-10" />
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 text-[15px] font-semibold leading-5 [word-break:normal] group-hover:underline sm:text-base">{company.name}</span>
                  <span className="mt-0.5 block truncate text-xs leading-4 text-muted-foreground sm:text-sm">{company.industry} · {company.city}</span>
                </span>
                {ranked && company.score !== null && <span className="shrink-0 text-right tabular-nums">
                  <span className="flex items-center justify-end gap-1 text-base font-bold text-foreground">
                    <Star className="size-3.5 fill-current" aria-hidden />{company.score.toFixed(1)}
                  </span>
                  <span className="block text-xs leading-4 text-muted-foreground">{company.reviewCount.toLocaleString("zh-CN")} 份评分</span>
                </span>}
              </Link>
            </li>
          ))}
        </ol>
      ) : (
        <Link href="/rate" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary-deep hover:underline">
          给公司打分<ArrowRight className="size-4" aria-hidden />
        </Link>
      )}
      {(ranked || count > 5) && <div className={`flex min-h-12 flex-wrap items-center justify-between gap-x-1 text-sm ${!ranked && count <= 10 ? "lg:hidden" : ""}`}>
        {ranked && <p className="text-xs text-muted-foreground">按均分排序 · 至少 3 人打分</p>}
        {count > 5 && (
          <div className="ml-auto flex items-center gap-3">
            {count > 10 && limit === 10 && (
              <button type="button" aria-controls="company-leaders-list" className="min-h-11 font-medium hover:underline" onClick={() => setLimit(count)}>
                {nextLabel(count)}
              </button>
            )}
            <button type="button" aria-controls="company-leaders-list" aria-expanded={expanded}
              className={`inline-flex min-h-11 shrink-0 items-center gap-1 font-semibold hover:underline ${count <= 10 ? "lg:hidden" : ""}`}
              onClick={() => {
                if (expanded) section.current?.scrollIntoView({ block: "start" })
                setLimit(expanded ? 5 : window.matchMedia("(min-width: 64rem)").matches ? count : 10)
              }}>
              {expanded ? (ranked ? "收起榜单" : "收起") : <>
                <span className="lg:hidden">{nextLabel(Math.min(count, 10))}</span>
                <span className="hidden lg:inline">{nextLabel(count)}</span>
              </>}
              <ChevronDown className={`size-4 ${expanded ? "rotate-180" : ""}`} aria-hidden />
            </button>
          </div>
        )}
      </div>}
    </section>
  )
}
