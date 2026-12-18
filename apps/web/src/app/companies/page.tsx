import Link from "next/link"
import { PenLine } from "lucide-react"

import { CompanyDirectory } from "@/components/company/company-directory"
import { SolidButton } from "@/components/ui/solid-button"
import { getCompanyLeaderboard } from "@/lib/server/company-leaders"

export const dynamic = "force-dynamic"

export default async function CompaniesPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams
  const leaderboard = await getCompanyLeaderboard()
  return (
    <section className="min-h-[calc(100vh-160px)] bg-background px-4 py-6 sm:px-8 sm:py-9">
      <div className="mx-auto w-full max-w-5xl">
      <header className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-2 text-xs font-semibold text-[#197354]">在场公司库</p>
          <h1 className="text-2xl font-semibold text-foreground sm:text-3xl">公司</h1>
          <p className="mt-2 text-sm text-muted-foreground">收录员工满 100 人的企业，以及精选的重点企业和学校。</p>
        </div>
        <SolidButton asChild variant="primary">
          <Link href="/submit/review">
            <PenLine className="size-4" />
            写评价
          </Link>
        </SolidButton>
      </header>

      <CompanyDirectory initialQuery={typeof q === "string" ? q : ""} leaderboard={leaderboard} />
      </div>
    </section>
  )
}
