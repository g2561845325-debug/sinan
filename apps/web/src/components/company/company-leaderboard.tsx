"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { ArrowRight, ChevronLeft, ChevronRight, Star } from "lucide-react"

import { CompanyLogo } from "@/components/company/company-logo"
import type { CompanyLeaderboardData } from "@/lib/server/company-leaders"

type Period = "year" | "month"

export function CompanyLeaderboard({ year, month, featured }: CompanyLeaderboardData) {
  const [period, setPeriod] = useState<Period>("year")
  const [canScroll, setCanScroll] = useState({ left: false, right: false })
  const trackRef = useRef<HTMLDivElement>(null)
  const selected = period === "year" ? year : month
  const ranked = selected.leaders.length > 0
  const cards = ranked ? selected.leaders : featured

  const updateScroll = useCallback(() => {
    const track = trackRef.current
    if (!track) return
    const next = {
      left: track.scrollLeft > 2,
      right: track.scrollLeft + track.clientWidth < track.scrollWidth - 2,
    }
    setCanScroll((current) => current.left === next.left && current.right === next.right ? current : next)
  }, [])

  useEffect(() => {
    const track = trackRef.current
    if (!track) return
    track.scrollLeft = 0
    const frame = requestAnimationFrame(updateScroll)
    const observer = new ResizeObserver(updateScroll)
    observer.observe(track)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
    }
  }, [period, updateScroll])

  function slide(direction: -1 | 1) {
    const track = trackRef.current
    if (!track) return
    track.scrollBy({ left: direction * track.clientWidth * 0.8, behavior: "smooth" })
  }

  return (
    <section className="mt-8 border-y border-border bg-[#f8f9f8] py-5 dark:bg-card sm:mt-9 sm:py-6" aria-labelledby="company-leaders-heading">
      <div className="flex flex-wrap items-end justify-between gap-4 px-4 sm:px-5">
        <div>
          <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">{selected.label}</p>
          <h2 id="company-leaders-heading" className="mt-1 text-lg font-semibold text-foreground sm:text-xl">{period === "year" ? "年度" : "本月"}公司评分榜</h2>
        </div>
        <div className="flex items-center gap-3">
          <div className="inline-flex rounded-lg border border-border bg-white p-0.5 dark:bg-background" role="group" aria-label="榜单周期">
            {(["year", "month"] as const).map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={period === value}
                onClick={() => setPeriod(value)}
                className={`min-h-9 rounded-md px-3 text-sm font-medium transition-colors ${period === value ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground"}`}
              >{value === "year" ? "年度" : "本月"}</button>
            ))}
          </div>
          <div className="flex items-center gap-1">
            <button type="button" aria-label="上一组公司" title="上一组公司" disabled={!canScroll.left} onClick={() => slide(-1)} className="grid size-9 place-items-center rounded-full border border-border bg-white text-foreground disabled:opacity-35 dark:bg-background"><ChevronLeft className="size-4" /></button>
            <button type="button" aria-label="下一组公司" title="下一组公司" disabled={!canScroll.right} onClick={() => slide(1)} className="grid size-9 place-items-center rounded-full border border-border bg-white text-foreground disabled:opacity-35 dark:bg-background"><ChevronRight className="size-4" /></button>
          </div>
        </div>
      </div>

      <p className="mt-2 px-4 text-xs text-muted-foreground sm:px-5">
        {ranked ? `按本${period === "year" ? "年度" : "月"}公开评价的平均分排序，每家公司至少 3 条评价。` : `${period === "year" ? "年度" : "本月"}榜单尚待更多公开评价，先看看这些公司。`}
      </p>

      {cards.length ? (
        <div
          ref={trackRef}
          onScroll={updateScroll}
          className="mt-4 flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain px-4 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:px-5"
          aria-label={ranked ? "公司评分排行" : "更多公司"}
        >
          {cards.map((company, index) => (
            <Link
              key={company.id}
              href={`/company/${company.id}`}
              className="group flex min-h-44 w-[248px] shrink-0 snap-start flex-col rounded-lg border border-[#dfe5e2] bg-white p-4 text-foreground shadow-[0_3px_12px_rgba(20,29,34,0.06)] transition-[border-color,box-shadow] hover:border-emerald-700/40 hover:shadow-[0_6px_18px_rgba(20,29,34,0.1)] focus-visible:outline-2 focus-visible:outline-ring dark:border-border dark:bg-background sm:w-[272px]"
            >
              <div className="flex items-start justify-between gap-3">
                <CompanyLogo name={company.name} website={company.website} logoUrl={company.logoUrl} />
                <span className="text-xs font-semibold text-muted-foreground">{ranked ? `#${index + 1}` : "未入榜"}</span>
              </div>
              <h3 className="mt-3 truncate font-semibold group-hover:underline">{company.name}</h3>
              <p className="mt-0.5 truncate text-xs text-muted-foreground">{company.industry} · {company.city}</p>
              <div className="mt-auto flex items-center justify-between gap-2 border-t border-border pt-3">
                {ranked && company.score !== null ? (
                  <span className="inline-flex items-center gap-1 font-semibold tabular-nums"><Star className="size-4 fill-emerald-700 text-emerald-700" aria-hidden="true" />{company.score.toFixed(1)}<span className="text-xs font-normal text-muted-foreground">/ 5</span></span>
                ) : <span className="text-xs text-muted-foreground">榜单评分待生成</span>}
                <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">{ranked ? `${company.reviewCount} 条评价` : "查看公司"}<ArrowRight className="size-3.5" aria-hidden="true" /></span>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 pt-4 sm:px-5">
          <p className="text-sm text-muted-foreground">暂无可展示的公司。</p>
          <Link href="/submit/review" className="inline-flex min-h-9 items-center gap-1 text-sm font-semibold text-emerald-700 hover:underline">写评价<ArrowRight className="size-4" aria-hidden="true" /></Link>
        </div>
      )}
    </section>
  )
}
