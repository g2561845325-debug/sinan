import Link from "next/link"
import { ChevronLeft, PenLine } from "lucide-react"
import { notFound } from "next/navigation"

import { CompanyEvidenceRail } from "@/components/company/company-evidence-rail"
import { CompanyLogo } from "@/components/company/company-logo"
import { CompanyRating, companyDisplayScore } from "@/components/company/company-rating"
import { ErrorState } from "@/components/common/error-state"
import { WebButton } from "@/components/ui/web-button"
import { getPublicCompanyDetail } from "@/lib/server/public-company-data"

export default async function CompanyRatingsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params

  let company: Awaited<ReturnType<typeof getPublicCompanyDetail>>
  try {
    company = await getPublicCompanyDetail(id)
  } catch {
    return <ErrorState title="评分暂时不可用" message="请稍后重试。" />
  }
  if (!company) notFound()

  return <section className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6">
    <WebButton asChild variant="ghost"><Link href={`/company/${id}`}><ChevronLeft className="size-4" />返回公司页</Link></WebButton>
    <header className="mt-4 flex flex-wrap items-start justify-between gap-5 border-b border-border pb-7">
      <div className="flex items-center gap-4"><CompanyLogo name={company.name} website={company.website} logoUrl={company.logoUrl} large /><div><p className="text-sm text-muted-foreground">{company.industry} · {company.city}</p><h1 className="text-2xl font-semibold sm:text-3xl">{company.name}的评分</h1></div></div>
      <WebButton asChild><Link href={`/submit/review?companyId=${encodeURIComponent(id)}`}><PenLine className="size-4" />写评价</Link></WebButton>
    </header>
    <div className="mt-7 grid gap-8 lg:grid-cols-[minmax(0,1fr)_280px]">
      <div className="min-w-0"><p className="text-sm text-muted-foreground">公开评价的方向评分</p><div className="mt-2"><CompanyRating score={companyDisplayScore(company.directionScore, company.reviewCount ?? 0)} prominent /></div><p className="mt-3 text-sm text-muted-foreground">共 {company.reviewCount ?? 0} 条公开评价。评分只是当前样本的平均值，请结合具体经历阅读。</p><Link href={`/company/${id}/reviews`} className="mt-5 inline-flex min-h-11 items-center text-sm font-semibold text-primary hover:underline">阅读员工评价</Link></div>
      <CompanyEvidenceRail company={company} />
    </div>
  </section>
}
