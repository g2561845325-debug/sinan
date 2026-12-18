"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { useQuery, keepPreviousData } from "@tanstack/react-query"
import { Building2, ChevronLeft, ChevronRight, Plus, X } from "lucide-react"
import { CompanyCard } from "@/components/company/company-card"
import { CompanyListSkeleton } from "@/components/company/company-list-skeleton"
import { CompanyLeaderboard } from "@/components/company/company-leaderboard"
import { SolidSearchInput } from "@/components/ui/solid-search-input"
import type { CompanyLeaderboardData } from "@/lib/server/company-leaders"
import type { CompanyListItem } from "@/lib/types"

type Page = { companies: CompanyListItem[], total: number, rated: number, pages: number, page: number, cities: string[] }
const control = "h-10 max-w-32 rounded-lg border border-input bg-card px-2 text-sm text-foreground focus-visible:outline-ring"
const action = "inline-flex min-h-10 items-center justify-center gap-1 rounded-lg px-3 text-sm font-medium text-primary-deep hover:bg-muted disabled:opacity-40"

export function CompanyDirectory({ leaderboard, initialQuery = "" }: { leaderboard: CompanyLeaderboardData, initialQuery?: string }) {
  const [query, setQuery] = useState(initialQuery)
  const [term, setTerm] = useState(initialQuery.trim())
  const [city, setCity] = useState("")
  const [sort, setSort] = useState("default")
  const [ratedOnly, setRatedOnly] = useState(false)
  const [page, setPage] = useState(1)
  useEffect(() => {
    const timer = setTimeout(() => { setTerm(query.trim()); setPage(1) }, 220)
    return () => clearTimeout(timer)
  }, [query])

  const params = new URLSearchParams({ view: "directory", q: term, city, sort, rated: ratedOnly ? "1" : "0", page: String(page) })
  const url = "/api/companies/search?" + params
  const { data, isPending, isFetching, error, refetch } = useQuery<Page>({
    queryKey: ["company-directory", url],
    queryFn: async ({ signal }) => {
      const response = await fetch(url, { signal })
      if (!response.ok) throw new Error("无法加载公司库")
      return response.json()
    },
    staleTime: 60_000,
    placeholderData: keepPreviousData,
  })
  const busy = isFetching || query.trim() !== term
  const filtered = Boolean(city || ratedOnly)
  const searching = Boolean(query.trim() || filtered)
  const addUrl = "/submit/review?mode=add-company&name=" + encodeURIComponent(query.trim())

  function clearFilters() {
    setCity("")
    setRatedOnly(false)
    setPage(1)
  }
  function changePage(next: number) {
    setPage(next)
    document.getElementById("company-results")?.focus({ preventScroll: true })
    document.getElementById("company-results")?.scrollIntoView({ block: "start" })
  }

  return (
    <div data-testid="company-directory">
      <div className="rounded-xl border border-border bg-card p-3 shadow-[0_2px_10px_rgba(20,29,34,0.035)] sm:p-4">
        <div className="grid items-center gap-3 lg:grid-cols-[minmax(0,1fr)_auto]">
          <div className="relative min-w-0">
            <SolidSearchInput value={query} onChange={setQuery} />
            {query && <button type="button" aria-label="清空搜索" className="absolute right-1 top-1 grid size-10 place-items-center rounded-lg bg-card text-muted-foreground hover:bg-muted" onClick={() => { setTerm(""); setQuery(""); setPage(1) }}><X className="size-4" /></button>}
          </div>
          <div className="flex flex-wrap items-center gap-2 text-sm sm:gap-3">
            <select aria-label="城市" value={city} onChange={e => { setCity(e.target.value); setPage(1) }} className={control}>
              <option value="">全部地区</option>
              {data?.cities.map(item => <option key={item} value={item}>{item}</option>)}
            </select>
            <select aria-label="排序" value={sort} onChange={e => { setSort(e.target.value); setPage(1) }} className={control}>
              <option value="default">综合排序</option>
              <option value="recent">最近收录</option>
              <option value="reviews">评价最多</option>
              <option value="score">评分最高</option>
            </select>
            <label className="inline-flex min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap text-foreground">
              <input type="checkbox" checked={ratedOnly} onChange={e => { setRatedOnly(e.target.checked); setPage(1) }} className="size-4 accent-primary" />
              只看有评价
            </label>
          </div>
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 text-sm">
          {!searching ? <div className="flex flex-wrap items-center gap-x-1 text-muted-foreground">
            <span className="mr-1 text-xs">试试搜索</span>
            {["大型国企", "央企", "上市公司", "在华外企", "科技独角兽", "国际学校"].map(example =>
              <button type="button" key={example} className="min-h-9 rounded-md px-2 text-xs font-medium hover:bg-muted hover:text-primary-deep" onClick={() => { setQuery(example); setTerm(example); setPage(1) }}>{example}</button>
            )}
          </div> : <button className={action} onClick={() => { setQuery(""); setTerm(""); clearFilters(); setSort("default") }}>清除搜索与筛选</button>}
          <Link className="inline-flex min-h-9 items-center gap-1 text-sm font-medium text-primary-deep hover:underline" href={addUrl}><Plus className="size-4" />添加公司</Link>
        </div>
      </div>
      {!searching && <CompanyLeaderboard {...leaderboard} />}

      <section id="company-results" tabIndex={-1} className="scroll-mt-20 outline-none" aria-label="公司列表" aria-busy={busy}>
        {isPending ? <div className="mt-5"><CompanyListSkeleton /></div> : error || !data ? (
          <div role="status" className="py-8 text-sm">公司数据暂时不可用。<button type="button" className={action} onClick={() => void refetch()}>重试</button></div>
        ) : <>
          <div className="flex flex-wrap items-center justify-between gap-2 py-5" aria-live="polite">
            <h2 className="text-lg font-semibold">{searching ? "搜索结果" : "全部公司"} <span className="ml-1 text-base font-medium tabular-nums text-primary-deep">{data.total.toLocaleString("zh-CN")}</span></h2>
            <span className="text-sm text-muted-foreground">{busy ? "正在查找…" : searching ? data.rated + " 家有评价" : "覆盖 " + data.cities.length + " 个城市及地区"}</span>
          </div>
          {data.total ? <>
            <div className="grid gap-4 sm:gap-5 lg:grid-cols-2">
              {data.companies.map(company => <CompanyCard key={company.id} company={company} query={term} />)}
            </div>
            {data.pages > 1 && <nav aria-label="公司列表分页" className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button type="button" className={action} disabled={page <= 1 || busy} onClick={() => changePage(page-1)}><ChevronLeft className="size-4" />上一页</button>
              <span className="text-sm tabular-nums">{data.page} / {data.pages}</span>
              <button type="button" className={action} disabled={page >= data.pages || busy} onClick={() => changePage(page+1)}>下一页<ChevronRight className="size-4" /></button>
            </nav>}
          </> : !busy && <div className="rounded-xl border border-dashed border-border px-5 py-12 text-center">
            <Building2 className="mx-auto size-8 text-primary-deep" />
            <h3 className="mt-3 font-semibold">{filtered ? "当前筛选条件下没有结果" : "还没找到你的公司？"}</h3>
            <p className="mt-2 text-sm text-muted-foreground">{filtered ? "公司登记地和办公地可能不同，也可以看看还没有评价的公司。" : "试试劳动合同上的公司全称，或补充公司资料。审核通过后就能在这里找到它。"}</p>
            {filtered ? <button className={action + " mt-4 border border-border"} onClick={clearFilters}>放宽筛选条件</button> :
              <Link className="mt-5 inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-primary px-5 text-sm font-medium text-primary-foreground" href={addUrl}><Plus className="size-4" />添加我的公司</Link>}
          </div>}
        </>}
      </section>
    </div>
  )
}
