"use client"

import { useState } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { ArrowRight, Bookmark, ChevronDown, Hash, MessagesSquare, PenLine, Search, ShieldCheck, SlidersHorizontal, TrendingUp, X } from "lucide-react"

import { CommunityDemoPost, CommunityReviewPost } from "@/components/community/community-post"
import { topTopics, useFeed, type Entry } from "@/components/community/feed"
import { useSavedDiscussions } from "@/components/community/saved-discussions"

const tabs = [["popular", "热议"], ["latest", "最新"], ["saved", "收藏"]] as const
type Tab = typeof tabs[number][0]
const selectStyle = "h-10 w-full min-w-0 rounded-lg border border-border bg-card px-2 text-sm"
const panel = "rounded-2xl border border-border bg-card"

function FeedFilters({ label, value, choices, set }: {
  label: string; value: string; choices: string[]; set: (value: string) => void
}) {
  return <select aria-label={label} className={selectStyle} value={value} onChange={event => set(event.target.value)}>
    <option value="">全部{label}</option>
    {[...new Set(choices.filter(Boolean))].sort().map(option => <option key={option}>{option}</option>)}
  </select>
}

function Explore({ topics, choose, topic }: { topics: [string, number][]; choose: (name: string) => void; topic: string }) {
  return <aside className="hidden space-y-4 lg:block" aria-label="发现讨论">
    {topics.length > 0 && <section className={panel + " px-5 pt-5 pb-3"}>
      <h2 className="mb-3 flex items-center gap-2 text-base font-semibold"><TrendingUp className="size-[19px] text-primary" />热门话题</h2>
      {topics.map(([name, count]) => <button key={name} aria-pressed={name === topic} onClick={() => choose(name)}
        className="group flex min-h-11 w-full items-center gap-2.5 rounded-lg text-left text-sm hover:text-primary aria-pressed:text-primary">
        <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground group-hover:bg-[#eaf6f0] group-hover:text-primary group-aria-pressed:bg-primary group-aria-pressed:text-white"><Hash className="size-4" /></span>
        <span className="truncate">{name}</span><span className="ml-auto shrink-0 text-xs text-muted-foreground">{count} 条讨论</span>
      </button>)}
    </section>}
    <section className="relative overflow-hidden rounded-2xl bg-[#e0f3ea] px-5 pt-5 pb-4 text-[#143f32]">
      <svg className="absolute right-0 bottom-0 w-[112px]" viewBox="0 0 112 110" fill="none" aria-hidden>
        <path d="M34 110V32L74 16V110" fill="#92d6b9" />
        <path d="M74 16L104 33V110H74" fill="#51ad8b" />
        <path d="M45 42L62 36M45 56L62 50M45 70L62 64M45 84L62 78" stroke="#f6fff7" strokeWidth="6" />
        <path d="M0 110V73L31 63V110" fill="#349471" />
        <path d="M31 63L53 75V110H31" fill="#217a61" />
        <path d="M10 84L22 80M10 96L22 92" stroke="#d7f4d4" strokeWidth="5" />
        <circle cx="22" cy="24" r="11" fill="#ffc268" />
        <path d="M68 110C60 91 81 77 92 89C101 69 120 79 124 110" fill="#15634d" />
      </svg>
      <h2 className="mb-1 font-semibold">找到你的公司</h2>
      <p className="text-[13px] text-[#466d5e]">看看同事们的工作体验</p>
      <Link href="/companies" className="mt-5 inline-flex min-h-9 items-center gap-1 rounded-full bg-white px-3.5 text-[13px] font-semibold text-primary hover:underline">浏览公司<ArrowRight className="size-3.5" /></Link>
    </section>
    <p className="flex gap-2 px-2 text-xs leading-5 text-muted-foreground"><ShieldCheck className="mt-0.5 size-4 shrink-0" />分享亲身经历时，请隐去姓名、联系方式和能识别个人身份的细节。</p>
  </aside>
}

function popularity(entry: Entry) {
  return entry.replies * 10 + entry.useful
}

function Feed({ companyId, initialTopic, tab, setTab, retry }: {
  companyId: string; initialTopic: string; tab: Tab; setTab: (tab: Tab) => void; retry: () => void
}) {
  const [query, setQuery] = useState("")
  const [topic, setTopic] = useState(initialTopic)
  const [industry, setIndustry] = useState("")
  const [city, setCity] = useState("")
  const [type, setType] = useState("")
  const [order, setOrder] = useState("")
  const [open, setOpen] = useState(false)
  const localSaved = useSavedDiscussions()
  const saved = tab === "saved" ? localSaved : null
  function chooseTab(value: Tab) {
    setTab(value)
    setOrder("")
  }
  function clear() {
    setQuery("")
    setTopic("")
    setIndustry("")
    setCity("")
    setType("")
    setOrder("")
  }

  const { entries, state, companyName, hasMore, more, busy, moreError } = useFeed(companyId, saved)
  const topics = topTopics(entries)
  const words = query.trim().toLowerCase().replace(/^#\s*/, "").split(/\s+/)
  const filtered = entries.filter(entry => {
    const text = [entry.company.name, entry.company.shortName, entry.content, ...entry.tags].join(" ").toLowerCase()
    return words.every(word => text.includes(word))
      && (!topic || entry.tags.includes(topic))
      && (!industry || industry === entry.company.industry)
      && (!city || city === entry.city)
      && (!type || ("demo" in entry && entry.demo.type === type))
  }).sort((a, b) => {
    if (order === "name") return a.company.name.localeCompare(b.company.name, "zh")
    if (order === "useful") return b.useful - a.useful
    if (tab === "popular") return popularity(b) - popularity(a)
    return b.date.localeCompare(a.date)
  })
  const filteredBy = [topic && "# " + topic, industry, city, type && (type === "question" ? "追问" : "补充")].filter(Boolean)
  const choose = (tag: string) => {
    setTopic(tag === topic ? "" : tag)
    document.getElementById("community-start")?.scrollIntoView({ block: "start" })
  }
  const demo = state === "demo"
  const ready = demo || state === "live"

  return <>
    <div className="mb-3 flex items-center gap-2.5 sm:mb-4">
      <label className="flex h-11 min-w-0 flex-1 items-center gap-2.5 rounded-xl border border-border bg-card px-3.5 text-muted-foreground focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/10">
        <Search className="size-[18px] shrink-0" />
        <input type="search" maxLength={160} value={query} onChange={event => setQuery(event.target.value)} placeholder="搜索讨论、公司或话题"
          aria-label="搜索讨论、公司或话题" className="h-full w-full min-w-0 bg-transparent text-base text-foreground outline-none placeholder:text-sm placeholder:text-muted-foreground sm:text-sm" />
      </label>
      <button aria-expanded={open} onClick={() => setOpen(!open)} aria-controls="feed-filters"
        className="flex h-11 items-center gap-2 rounded-xl border border-border bg-card px-3.5 text-sm font-medium hover:border-primary aria-expanded:border-primary aria-expanded:text-primary">
        <SlidersHorizontal className="size-4" />筛选{(industry || city || type || order) && <span className="size-1.5 rounded-full bg-primary" />}
      </button>
    </div>
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_288px]">
      <div className="min-w-0">
        <div id="feed-filters" hidden={!open} className={panel + " mb-2 p-3.5"}>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <FeedFilters label="行业" value={industry} choices={entries.map(entry => entry.company.industry)} set={setIndustry} />
            <FeedFilters label="城市" value={city} choices={entries.map(entry => entry.city)} set={setCity} />
            {demo && <select className={selectStyle} aria-label="讨论类型" value={type} onChange={e => setType(e.target.value)}>
              <option value="">全部类型</option><option value="question">追问</option><option value="supplement">补充</option>
            </select>}
            <select className={selectStyle} aria-label="排序" value={order} onChange={e => setOrder(e.target.value)}>
              <option value="">默认排序</option><option value="useful">有用数优先</option><option value="name">公司名称</option>
            </select>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 text-[13px]">
            {topics.map(([tag]) => <button key={tag} aria-pressed={topic === tag} onClick={() => choose(tag)} className="min-h-9 text-muted-foreground hover:text-primary aria-pressed:font-bold aria-pressed:text-primary"># {tag}</button>)}
            <button onClick={clear} className="ml-auto min-h-9 font-medium text-primary">重置</button>
          </div>
        </div>
        <div className="mb-3 flex items-center justify-between gap-1 px-1">
          <div className="flex gap-5 sm:gap-7" role="group" aria-label="社区内容">
            {tabs.map(([id, label]) => <button key={id} onClick={() => chooseTab(id)} aria-pressed={tab === id}
              className="relative flex min-h-10 items-center gap-1 text-[15px] font-medium text-muted-foreground hover:text-primary aria-pressed:font-semibold aria-pressed:text-foreground aria-pressed:after:absolute aria-pressed:after:inset-x-1 aria-pressed:after:bottom-0 aria-pressed:after:h-[3px] aria-pressed:after:rounded-full aria-pressed:after:bg-primary">
              {id === "saved" && <Bookmark className="size-3.5" />}{label}
            </button>)}
          </div>
          {ready && <span role="status" className="text-right text-xs text-muted-foreground">{demo ? "演示内容 · " : hasMore ? "已加载 · " : ""}{filtered.length} 条</span>}
        </div>
        {companyId && <div className={panel + " mb-3 flex items-center justify-between gap-3 px-4 py-3 text-sm"}>
          <Link href={"/company/" + encodeURIComponent(companyId)} className="truncate font-semibold hover:text-primary hover:underline">{companyName || "所选公司"}的讨论</Link>
          <Link className="shrink-0 text-primary" href="/community">全部公司</Link>
        </div>}
        {(filteredBy.length > 0 || query.trim()) && <div className="mb-2 flex items-center justify-between gap-2 px-1 text-[13px] text-primary">
          <span className="truncate">{filteredBy.join(" · ") || "搜索结果"}</span>
          <button onClick={clear} className="flex min-h-8 shrink-0 items-center gap-1"><X className="size-3.5" />清除筛选</button>
        </div>}
        {saved && <p className="mb-3 px-1 text-xs text-muted-foreground">收藏仅保存在当前浏览器中。</p>}
        {state === "loading" && <div role="status" aria-label="正在加载讨论" className="space-y-3">
          {[0, 1, 2].map(n => <div key={n} className={panel + " space-y-4 p-6 motion-safe:animate-pulse"}>
            <div className="h-8 w-1/3 rounded-lg bg-muted" /><div className="h-4 rounded bg-muted" /><div className="h-4 w-2/3 rounded bg-muted" />
          </div>)}
        </div>}
        {state === "error" && <div className={panel + " p-10 text-center text-sm"}>暂时无法读取讨论 <button className="text-primary" onClick={retry}>重新加载</button></div>}
        {ready && !filtered.length && <div className={panel + " px-4 py-12 text-center"}>
          <MessagesSquare className="mx-auto mb-4 size-8 text-primary" />
          <h2 className="font-semibold">{entries.length ? "没有匹配的讨论" : saved ? "暂时没有收藏的讨论" : demo ? "暂无相关演示讨论" : "还没有公开讨论"}</h2>
          {entries.length ? <button onClick={clear} className="mt-3 text-sm text-primary">清除筛选，查看全部</button>
            : saved ? <button onClick={() => chooseTab("popular")} className="mt-3 text-sm text-primary">去热议看看</button>
            : <Link href={submitLink(companyId)} className="mt-3 inline-block text-sm text-primary">分享经历</Link>}
          {query.trim() && <Link prefetch={false} href={"/companies?q=" + encodeURIComponent(query.trim())}
            className="mx-auto mt-3 flex w-fit items-center gap-1 rounded-full bg-[#eaf6f0] px-4 py-2.5 text-sm font-semibold text-primary hover:underline">
            在公司库中查找<ArrowRight className="size-4" />
          </Link>}
        </div>}
        <div className="space-y-3.5">
          {filtered.map(entry => "demo" in entry
            ? <CommunityDemoPost key={entry.id} item={entry.demo} replyCount={entry.replies} preview={entry.preview} onTopic={choose} />
            : <CommunityReviewPost key={entry.id} review={entry.review} company={{ id: entry.companyId, name: entry.company.shortName || entry.company.name }} onTopic={choose} />)}
        </div>
        {hasMore && <button onClick={more} disabled={busy} className="mx-auto mt-4 flex min-h-11 items-center gap-1 text-sm text-primary">
          {busy ? "加载中…" : moreError ? "加载失败，点此重试" : "加载更多讨论"}<ChevronDown className="size-4" />
        </button>}
        <Link href="/companies" className="mt-5 flex min-h-11 items-center justify-center gap-1 text-sm text-primary lg:hidden">浏览公司<ArrowRight className="size-4" /></Link>
      </div>
      <Explore topics={topics} choose={choose} topic={topic} />
    </div>
  </>
}

function submitLink(id: string) {
  return id ? "/submit/review?companyId=" + encodeURIComponent(id) : "/submit/review"
}

export default function CommunityPage() {
  const params = useSearchParams()
  const [tab, setTab] = useState<Tab>("popular")
  const [attempt, setAttempt] = useState(0)
  const id = params.get("companyId") || ""
  const topic = params.get("topic") || ""
  return <section className="min-h-screen bg-[#f5f7f6] px-3 py-5 sm:px-7 sm:py-8">
    <div id="community-start" className="mx-auto max-w-[1040px] scroll-mt-24">
      <Link href="/community" className="inline-flex min-h-11 items-center text-sm font-semibold text-primary-deep">← 返回职场社区</Link>
      <header className="mb-4 flex items-center justify-between gap-2 px-1 sm:mb-6">
        <h1 className="text-[25px] leading-tight font-bold tracking-tight sm:text-[30px]">长评价与追问</h1>
        <Link href={submitLink(id)} className="inline-flex min-h-10 items-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-white transition-colors hover:bg-[#0e6444] sm:min-h-11 sm:px-5">
          <PenLine className="size-4" />分享经历
        </Link>
      </header>
      <Feed key={[id, topic, tab === "saved", attempt].join(":")} companyId={id}
        initialTopic={tab === "saved" ? "" : topic} tab={tab} setTab={setTab} retry={() => setAttempt(attempt + 1)} />
    </div>
  </section>
}
