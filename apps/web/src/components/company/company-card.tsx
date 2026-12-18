import Link from "next/link"
import { ArrowRight, Star } from "lucide-react"

import { companyDisplayScore } from "./company-rating"
import { CompanyLogo } from "./company-logo"

import type { CompanyListItem } from "@/lib/api/types"
import type { Company } from "@/lib/types"
import { isDemoCompanyId } from "@/lib/demo-company"

type CompanyCardCompany = Company | CompanyListItem

export function CompanyCard({ company, query = "", variant = "directory" }: { company: CompanyCardCompany; query?: string; variant?: "directory" | "feed" }) {
  const displayName = (company as CompanyListItem).shortName ?? company.name
  const reviewCount = company.reviewCount ?? 0
  const score = companyDisplayScore(company.directionScore, reviewCount)
  const identity = company as CompanyListItem
  const code = identity.aliases?.find(term => /^\d{6}$/.test(term))
  const fullName = identity.registeredName !== displayName ? identity.registeredName : null
  const school = company.industry.startsWith("教育 / ")
  const summary = [fullName, code, company.description || company.highlights?.slice(0, 2).join(" · ")].filter(Boolean).join(" · ")
  const compact = (value: string) => value.normalize("NFKC").toLowerCase().replace(/\s+/g, "")
  const term = compact(query)
  const matchedAlias = term && !["国际学校", "在华外企", "科技独角兽", "上市公司", "央企", "大型国企", "独角兽", "国企", "外企"].includes(term) && !compact(displayName).includes(term)
    ? identity.aliases?.find(alias => compact(alias) === term && alias !== code && alias !== fullName)
      ?? [identity.englishName, ...(identity.aliases ?? [])].find(alias => alias && alias !== code && alias !== fullName && compact(alias).includes(term))
    : null
  const isFeed = variant === "feed"

  return (
    <Link
      href={`/company/${company.id}`}
      data-testid={isFeed ? "company-feed-item" : "company-directory-item"}
      className={`group flex min-w-0 flex-col text-foreground transition-[border-color,background-color,box-shadow,transform] duration-200 ease-[var(--ease-out-quart)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${isFeed ? "border-b border-border bg-card px-4 py-5 hover:bg-muted-hover sm:px-6" : "min-h-36 rounded-lg border border-border bg-card p-4 shadow-[0_2px_10px_rgba(20,29,34,0.055)] hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-[0_10px_24px_rgba(20,29,34,0.11)] active:translate-y-0 active:shadow-[0_2px_10px_rgba(20,29,34,0.055)] sm:p-5"}`}
      aria-label={`查看${displayName}，${score === null ? "暂无评分" : `方向评分 ${score.toFixed(1)} 分（满分 5 分）`}，${reviewCount} 条评价`}
    >
      {isFeed ? <p className="mb-3 text-xs font-medium text-muted-foreground">{isDemoCompanyId(company.id) ? "演示公司" : reviewCount > 0 ? "热门公司" : "新收录公司"}</p> : null}
      <div className="flex min-w-0 items-start gap-3">
        <CompanyLogo name={displayName} website={company.website} logoUrl={(company as CompanyListItem).logoUrl} />
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
            <h3 className="min-w-0 break-words text-base font-semibold leading-snug group-hover:underline sm:text-lg">{displayName}</h3>
            {score === null ? <span className="text-sm text-muted-foreground">暂无评分</span> : <span className="inline-flex items-center gap-1 text-sm font-semibold tabular-nums"><span>{score.toFixed(1)}</span><Star className="size-3.5 fill-current text-[#16704f]" aria-hidden="true" /></span>}
            {isDemoCompanyId(company.id) ? <span className="rounded border border-border px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">演示</span> : null}
          </div>
          <p className="mt-0.5 truncate text-sm text-muted-foreground">{company.industry} · {company.city}{company.size ? ` · ${company.size}` : ""}</p>
        </div>
      </div>
      {matchedAlias ? <p className="mt-2 break-words text-sm text-primary-deep">匹配名称 · {matchedAlias}</p> : null}
      {summary ? <p className="mt-3 line-clamp-2 break-words text-sm leading-5 text-muted-foreground">{summary}</p> : null}
      <div className="mt-auto flex items-center justify-between gap-3 pt-3">
        <span className="text-xs text-muted-foreground">{reviewCount ? `${reviewCount.toLocaleString()} 条评价` : "暂无评价"}</span>
        <span className="inline-flex min-h-8 items-center gap-1 text-sm font-semibold text-emerald-700 group-hover:underline">{school ? "查看学校" : "查看公司"}<ArrowRight className="size-4" aria-hidden="true" /></span>
      </div>
    </Link>
  )
}
