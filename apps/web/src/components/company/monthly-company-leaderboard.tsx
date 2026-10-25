import Link from "next/link"
import { ArrowRight, Star } from "lucide-react"

import { CompanyLogo } from "@/components/company/company-logo"
import type { MonthlyCompanyLeaders } from "@/lib/server/monthly-company-leaders"

export function MonthlyCompanyLeaderboard({ monthLabel, leaders }: MonthlyCompanyLeaders) {
  return (
    <section className="mt-8 border-y border-border bg-white py-5 sm:mt-9 sm:rounded-lg sm:border sm:px-5" aria-labelledby="monthly-leaders-heading">
      <div className="flex flex-wrap items-end justify-between gap-3 px-4 sm:px-0">
        <div>
          <p className="text-xs font-medium text-emerald-700">{monthLabel}</p>
          <h2 id="monthly-leaders-heading" className="mt-1 text-lg font-semibold text-foreground sm:text-xl">本月公司评分榜</h2>
        </div>
        <span className="text-xs text-muted-foreground">每家公司至少 3 条公开评价</span>
      </div>

      {leaders.length ? (
        <div className="mt-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 sm:px-0" aria-label="本月评分最高的公司">
          {leaders.map((company, index) => (
            <Link
              key={company.id}
              href={`/company/${company.id}`}
              className="group flex w-[236px] shrink-0 snap-start flex-col rounded-lg border border-border bg-card p-4 text-foreground transition-colors hover:border-emerald-700/40 focus-visible:outline-2 focus-visible:outline-ring sm:w-[252px]"
            >
              <div className="flex items-center justify-between gap-3">
                <CompanyLogo name={company.name} website={company.website} logoUrl={company.logoUrl} />
                <span className="text-sm font-semibold tabular-nums text-muted-foreground">#{index + 1}</span>
              </div>
              <h3 className="mt-3 truncate font-semibold group-hover:underline">{company.name}</h3>
              <p className="mt-0.5 truncate text-xs text-muted-foreground">{company.industry} · {company.city}</p>
              <div className="mt-4 flex items-end justify-between gap-2 border-t border-border pt-3">
                <span className="inline-flex items-center gap-1 font-semibold tabular-nums"><Star className="size-4 fill-emerald-700 text-emerald-700" aria-hidden="true" />{company.score.toFixed(1)}<span className="text-xs font-normal text-muted-foreground">/ 5</span></span>
                <span className="text-xs text-muted-foreground">{company.reviewCount} 条本月评价</span>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 pt-4 sm:px-0">
          <p className="text-sm text-muted-foreground">本月尚无满足条件的公司，榜单会随公开评价更新。</p>
          <Link href="/submit/review" className="inline-flex min-h-9 items-center gap-1 text-sm font-semibold text-emerald-700 hover:underline">写评价<ArrowRight className="size-4" aria-hidden="true" /></Link>
        </div>
      )}
    </section>
  )
}
