import Image from "next/image"
import Link from "next/link"
import { ArrowRight, Building2, ChartNoAxesCombined, ChevronRight, Globe2, GraduationCap, Landmark, Rocket, Star, MessagesSquare } from "lucide-react"

import { HomeCompanyFeed } from "@/components/company/home-company-feed"
import { HomeCompanySearch } from "@/components/company/home-company-search"
import { discoveryCompanies } from "@/lib/server/directory/discovery"

export const dynamic = "force-dynamic"

const categories = [
  { label: "上市公司", icon: ChartNoAxesCombined, tone: "bg-emerald-50 text-emerald-700" },
  { label: "在华外企", icon: Globe2, tone: "bg-sky-50 text-sky-700" },
  { label: "科技独角兽", icon: Rocket, tone: "bg-violet-50 text-violet-700" },
  { label: "大型国企", icon: Landmark, tone: "bg-amber-50 text-amber-700" },
  { label: "国际学校", icon: GraduationCap, tone: "bg-rose-50 text-rose-600" },
]

export default async function HomePage() {
  const initial = await discoveryCompanies().catch(() => null)
  return (
    <div data-testid="home-recommend-feed">
      <header className="discovery-hero">
        <div className="mx-auto grid w-full max-w-page items-center gap-5 px-4 sm:px-8 md:grid-cols-[1.15fr_1fr] lg:gap-16">
          <div className="min-w-0 py-7 sm:py-9 lg:py-10">
            <h1 className="discovery-heading" aria-label="找到适合你的公司">找到<span>适合你</span>的公司</h1>
            <p className="mt-4 text-sm leading-relaxed text-foreground/75 sm:text-base lg:text-lg">看员工评分，聊职场日常，了解真实的工作体验。</p>
            <HomeCompanySearch />
            <div className="mt-2 flex items-center gap-5 text-sm font-semibold sm:gap-7">
              <Link href="/rate" className="inline-flex min-h-11 items-center gap-2 rounded-full bg-foreground px-5 text-background hover:opacity-90"><Star className="size-4 fill-current" />给我的公司打分</Link>
              <Link href="/community" className="inline-flex min-h-11 items-center gap-2 text-primary-deep hover:underline"><MessagesSquare className="size-5" />逛职场社区</Link>
            </div>
          </div>
          <Image src="/discover.webp" alt="" width={1683} height={935} unoptimized preload
            className="hidden w-full md:block" />
        </div>
      </header>
      <div className="mx-auto grid max-w-page items-start gap-7 px-4 pt-6 pb-14 sm:px-8 sm:pt-9 lg:grid-cols-[minmax(0,1fr)_30%] lg:gap-9">
        <HomeCompanyFeed initial={initial} />
        <aside aria-label="探索更多" className="grid gap-5 sm:grid-cols-2 lg:grid-cols-1">
          <section className="rounded-2xl border border-border bg-card px-5 pt-5 pb-3 sm:px-6">
            <h2 className="mb-2 text-lg font-bold">按类别探索</h2>
            {categories.map(({ label, icon: Icon, tone }) => (
              <Link key={label} href={"/companies?q=" + encodeURIComponent(label)}
                className="group flex min-h-14 items-center gap-3 border-b border-border/70 py-2 text-[15px] font-medium last:border-0 hover:text-primary">
                <span className={"grid size-9 place-items-center rounded-xl " + tone}><Icon className="size-[19px]" /></span>
                {label}<ChevronRight className="ml-auto size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
              </Link>
            ))}
          </section>
          <section className="relative overflow-hidden rounded-2xl bg-primary-tint p-6">
            <Building2 aria-hidden className="absolute -right-4 -bottom-5 size-32 -rotate-12 text-primary/15" strokeWidth={1.35} />
            <h2 className="text-lg font-bold">公司研究</h2>
            <p className="mt-2 max-w-56 text-sm leading-6 text-foreground/75">对比职业机会、成长空间和工作节奏。</p>
            <Link href="/research" aria-label="公司研究" className="mt-3 inline-flex min-h-11 items-center gap-2 text-sm font-bold text-primary-deep hover:underline">查看研报<ArrowRight className="size-4" /></Link>
          </section>
        </aside>
      </div>
    </div>
  )
}
