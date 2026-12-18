import { CompanyDirectory } from "@/components/company/company-directory"
import { getCompanyLeaderboard } from "@/lib/server/company-leaders"

export const dynamic = "force-dynamic"
export const metadata = { title: "公司库 | 在场" }

export default async function CompaniesPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams
  const term = typeof q === "string" ? q.trim().slice(0, 160) : ""
  const leaderboard = term ? null : await getCompanyLeaderboard()
  return (
    <section className="mx-auto min-h-[calc(100vh-160px)] w-full max-w-page px-4 py-7 sm:px-8 sm:py-10">
      <h1 className="text-2xl font-bold sm:text-3xl">公司库</h1>
      <p className="mt-2 mb-6 text-sm text-muted-foreground sm:text-base">按名称、品牌或股票代码查找公司，比较不同地区的工作体验。</p>
      <CompanyDirectory key={term} initialQuery={term} leaderboard={leaderboard} />
    </section>
  )
}
