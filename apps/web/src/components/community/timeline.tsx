"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query"
import { BadgeCheck, Bookmark, Building2, Check, ChevronDown, CircleUserRound, Copy, Hash, Heart, House, MessageCircle, MessagesSquare, PenLine, RefreshCw, Search, ShieldCheck, Star, Trash2, X } from "lucide-react"
import { toast } from "sonner"
import { CompanyPicker, type CompanyChoice } from "@/components/company/company-picker"
import { CompanyLogo } from "@/components/company/company-logo"
import { SaveCompany } from "@/components/company/save-company"
import { WebButton } from "@/components/ui/web-button"
import { useAuth } from "@/lib/auth-context"
import { postError, topics, type CommunityItem, type Timeline, type Topic } from "@/lib/community"
import { withNext } from "@/lib/navigation"

type Board = { company?: CompanyChoice; back: string; viewer?: string; live: boolean }
type Filters = { companyId?: string; tab?: string; topic?: string; q?: string; parent?: string; thread?: string }
const tabOptions = [["latest", "最新"], ["popular", "热门"], ["following", "已关注"], ["saved", "已收藏"], ["mine", "我的帖子"]]
const panel = "rounded-2xl border border-border bg-card"
const iconButton = "inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full text-sm hover:bg-muted hover:text-primary"
const audience = "全站社区"

function useTimeline(filters: Filters, viewer?: string, initial?: Timeline) {
  const { loading } = useAuth()
  const query = useInfiniteQuery({
    queryKey: ["community", viewer, filters], enabled: !loading,
    initialData: initial ? { pages: [initial], pageParams: [0] } : undefined,
    initialPageParam: 0, staleTime: 15_000, refetchInterval: filters.parent ? false : 45_000,
    queryFn: async ({ pageParam, signal }): Promise<Timeline> => {
      const params = new URLSearchParams({ offset: String(pageParam) })
      for (const [key, value] of Object.entries(filters)) if (value) params.set(key, value)
      const res = await fetch("/api/community?" + params, { signal, cache: "no-store" })
      if (!res.ok) throw new Error("暂时无法加载讨论")
      return res.json()
    },
    getNextPageParam: (last, pages) => last.more ? pages.length * 12 : undefined,
  })
  const items = query.data?.pages.flatMap(page => page.items) ?? []
  return { ...query, items: Array.from(new Map(items.map(p => [p.id, p])).values()) }
}

function useWrite(board: Board) {
  const client = useQueryClient()
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  async function write(method: "POST" | "DELETE" | "PUT", body: object) {
    if (busy) return
    const login = () => router.push(withNext("/login", board.back))
    if (!board.viewer) return login()
    setBusy(true)
    try {
      const response = await fetch("/api/community", {
        method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
      })
      if (response.status === 401) return login()
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || "请稍后重试")
      await client.invalidateQueries({ queryKey: ["community"] })
      return result
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "网络异常，请稍后重试")
    } finally { setBusy(false) }
  }
  return { busy, write }
}

function Composer({ board, parent, posted, topic }: { board: Board; parent?: CommunityItem; posted?: () => void; topic?: string }) {
  const [text, setText] = useState("")
  const [selectedTopic, setCategory] = useState<Topic>()
  const category = selectedTopic ?? topics.find(t => t === topic) ?? topics[0]
  const [company, setCompany] = useState(board.company)
  const [picking, setPicking] = useState(false)
  const { busy, write } = useWrite(board)
  const hint = text && postError(text)
  const input = useRef<HTMLTextAreaElement>(null)
  const login = withNext("/login", board.back)
  const placeholder = parent ? "写下你的回复…" : board.company ? "聊聊在" + board.company.name + "的工作日常，或向同事提问…" : "今天工作怎么样？聊聊你的想法，或问个问题…"
  return <div className={parent ? "mt-3 rounded-xl border border-border bg-card p-3" : "border-b border-border px-4 py-4 sm:px-6 sm:py-5"}>
    <div className="flex gap-3">
      {!parent && <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary-tint text-primary-deep"><CircleUserRound className="size-6" /></span>}
      <textarea ref={input} id={parent ? undefined : "compose-post"} aria-label={parent ? "写回复" : "发布讨论"} maxLength={1200} rows={parent ? 2 : 3}
        placeholder={placeholder} value={text} readOnly={!board.viewer || busy}
        className="min-w-0 flex-1 resize-y rounded-lg py-1 focus-visible:ring-2 focus-visible:ring-primary/25 text-base leading-7 outline-none placeholder:text-muted-foreground sm:text-[17px]"
        onChange={e => setText(e.target.value)} />
    </div>
    {hint && <p className="my-2 text-xs text-destructive-bright" role="alert">{hint}</p>}
    {picking && <div className="my-3"><CompanyPicker onPick={item => { setCompany(item); setPicking(false); input.current?.focus() }} /></div>}
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      {!parent && <label className="relative inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary-deep">
        <Hash className="size-4" />{category}<ChevronDown className="size-3.5" />
        <select aria-label="选择话题" value={category} onChange={e => setCategory(e.target.value as Topic)} className="absolute inset-0 w-full cursor-pointer opacity-0">
          {topics.map(t => <option key={t}>{t}</option>)}
        </select>
      </label>}
      {!parent && !board.company && <button className="inline-flex min-h-11 max-w-36 items-center gap-1 text-sm text-muted-foreground hover:text-primary"
        onClick={() => { if (company) setCompany(undefined); else setPicking(!picking) }}>
        <Building2 className="size-4 shrink-0" /><span className="truncate">{company?.name || "关联公司"}</span>{(company || picking) && <X className="size-4 shrink-0" />}
      </button>}
      {text && <span className="text-xs tabular-nums text-muted-foreground">{text.length}/1200</span>}
      {board.viewer ? <WebButton className="ml-auto rounded-full px-5" disabled={busy || !text.trim() || !!hint || picking}
        onClick={async () => {
          const item = await write("POST", { topic: parent?.topic ?? category, content: text.trim(), parentId: parent?.id ?? null,
            companyId: parent ? parent.companyId : company?.id ?? null })
          if (item) {
            setText("")
            setCategory(undefined)
            setCompany(board.company)
            toast.success(item.pending ? "已提交，审核后公开" : parent ? "已回复" : "已发布")
            posted?.()
          }
        }}>{busy ? "发送中…" : parent ? "回复" : "发布"}</WebButton> :
        <WebButton asChild className="ml-auto rounded-full px-4"><Link href={login}>{parent ? "登录回复" : "登录发帖"}</Link></WebButton>}
    </div>
    {!parent && <p className="mt-2 flex items-center gap-1 text-xs leading-5 text-muted-foreground">
      <ShieldCheck className="size-3.5 shrink-0" />匿名发言 · {board.live ? "预览区即时可见" : "审核通过后公开"} · 请勿透露个人信息
    </p>}
  </div>
}

const tones = ["bg-emerald-100 text-emerald-800", "bg-indigo-100 text-indigo-800", "bg-amber-100 text-amber-800", "bg-sky-100 text-sky-800", "bg-rose-100 text-rose-800", "bg-violet-100 text-violet-800"]
function relativeTime(text: string) {
  const minutes = Math.floor((Date.now() - Date.parse(text)) / 60000)
  return minutes < 1 ? "刚刚" : minutes < 60 ? minutes + " 分钟前" : minutes < 1440 ? Math.floor(minutes / 60) + " 小时前" :
    new Date(text).toLocaleDateString("zh-CN", { month: "short", day: "numeric" })
}

function Post({ board, item, child, expanded, chooseTopic }: {
  board: Board; item: CommunityItem; child?: boolean; expanded?: boolean; chooseTopic?: (topic: string) => void
}) {
  const [open, setOpen] = useState(!!expanded)
  const [copied, setCopied] = useState(false)
  const { busy, write } = useWrite({ ...board, back: child ? board.back : "/community?thread=" + item.id })
  const [confirm, setConfirm] = useState(false)
  const slot = item.prompt ? topics.findIndex(t => t === item.topic) : item.label.charCodeAt(item.label.length - 1)
  const url = "/community?thread=" + item.id
  return <article className={child ? "border-t border-border py-3" : "border-b border-border px-4 pt-5 pb-2 sm:px-6"}>
    <div className="flex items-start gap-3">
      <span className={"grid shrink-0 place-items-center rounded-full " + (child ? "size-8 " : "size-10 ") + tones[Math.abs(slot) % tones.length]}>
        {item.prompt ? <MessagesSquare className="size-5" /> : <span className="text-xs font-bold">{item.label.slice(-2)}</span>}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
          <strong>{item.label}</strong>
          {item.verified && <span className="inline-flex items-center gap-1 text-xs text-primary"><BadgeCheck className="size-4" />在职认证</span>}
          {item.mine && <span className="text-xs text-primary-deep">我</span>}
          <time suppressHydrationWarning dateTime={item.createdAt} className="text-xs text-muted-foreground">· {relativeTime(item.createdAt)}</time>
          {item.pending && <span className="text-xs text-amber-700">待审核 · 仅自己可见</span>}
          {item.mine && <button disabled={busy} onClick={() => setConfirm(!confirm)} aria-label="删除发言" className="ml-auto p-2 text-muted-foreground hover:text-destructive-bright"><Trash2 className="size-4" /></button>}
        </div>
        {confirm && <div className="my-2 flex items-center gap-4 text-sm"><span>确认删除？</span>
          <button disabled={busy} className="min-h-10 font-bold text-destructive-bright" onClick={() => void write("DELETE", { id: item.id })}>删除</button>
          <button onClick={() => setConfirm(false)}>取消</button></div>}
        {!child && <div className="mt-1 flex flex-wrap items-center gap-x-3 text-[13px]">
          {item.company && <Link href={"/company/" + item.companyId + "/community"} className="inline-flex items-center gap-1 font-semibold text-primary-deep hover:underline"><Building2 className="size-3.5" />{item.company}社区</Link>}
          <button className="leading-6 text-muted-foreground hover:text-primary" onClick={() => chooseTopic?.(item.topic)}>#{item.topic}</button>
        </div>}
        <p className="mt-2 whitespace-pre-wrap [overflow-wrap:anywhere] text-[15px] leading-7 text-foreground sm:text-base">{item.content}</p>
        {!child && !item.pending && <div className="mt-1 -ml-2 flex max-w-sm justify-between text-muted-foreground">
          <button className={iconButton} aria-expanded={open} aria-label={"回复 " + item.replies} onClick={() => setOpen(!open)}><MessageCircle className="size-[18px]" />{item.replies || "回复"}</button>
          <button className={iconButton + " aria-pressed:text-rose-600"} aria-pressed={item.liked} disabled={busy} aria-label={item.liked ? "取消赞" : "点赞"}
            onClick={() => void write("PUT", { kind: "like", id: item.id, active: !item.liked })}><Heart className={"size-[18px] " + (item.liked ? "fill-current" : "")} />{item.likes || "赞"}</button>
          <button className={iconButton + " aria-pressed:text-primary"} aria-pressed={item.saved} disabled={busy} aria-label={item.saved ? "取消收藏帖子" : "收藏帖子"}
            onClick={() => void write("PUT", { kind: "save", id: item.id, active: !item.saved })}><Bookmark className={"size-[18px] " + (item.saved ? "fill-current" : "")} /></button>
          <button className={iconButton} aria-label="复制帖子链接" onClick={async () => {
            try { await navigator.clipboard.writeText(location.origin + url); setCopied(true); toast.success("已复制帖子链接") }
            catch { window.prompt("复制帖子链接", location.origin + url) }
          }}>{copied ? <Check className="size-[18px]" /> : <Copy className="size-[18px]" />}</button>
        </div>}
      </div>
    </div>
    {!child && open && !item.pending && <Replies board={{ ...board, back: url }} parent={item} />}
  </article>
}

function More({ query }: { query: ReturnType<typeof useTimeline> }) {
  if (query.isError) return <button className="min-h-14 w-full text-sm text-primary-deep" onClick={() => void query.refetch()}>加载失败，点此重试</button>
  if (!query.hasNextPage) return null
  return <button disabled={query.isFetchingNextPage} className="min-h-14 w-full text-sm font-semibold text-primary-deep hover:underline"
    onClick={() => void query.fetchNextPage()}>{query.isFetchingNextPage ? "正在加载…" : "加载更多"}</button>
}

function Replies({ board, parent }: { board: Board; parent: CommunityItem }) {
  const query = useTimeline({ parent: parent.id }, board.viewer)
  return <div className="mb-3 space-y-3 sm:ml-12">
    <Composer board={board} parent={parent} />
    {query.items.map(reply => <Post key={reply.id} child board={board} item={reply} />)}
    <More query={query} />
  </div>
}

type Props = { initial?: Timeline; company?: CompanyChoice; embedded?: boolean; thread?: string; initialTopic?: string }
export function CommunityTimeline(props: Props) {
  const { user, loading } = useAuth()
  return <Feed key={user?.id ?? "guest"} {...props} viewer={user?.id} loading={loading} />
}

function Feed({ company, embedded, thread, initialTopic, viewer, loading, initial }: Props & { viewer?: string; loading: boolean }) {
  const [tab, setTab] = useState("latest")
  const [topic, setTopic] = useState(initialTopic || "")
  const [query, setQuery] = useState("")
  const [q, setQ] = useState("")
  const back = company ? "/company/" + company.id + "/community" : thread ? "/community?thread=" + thread : "/community"
  const router = useRouter()
  const feed = useTimeline({ companyId: company?.id, thread, tab, topic, q }, viewer,
    !viewer && tab === "latest" && !q && topic === (initialTopic || "") ? initial : undefined)
  const board = { company, viewer, back, live: feed.data?.pages[0].live ?? false }
  const choose = (value: string) => {
    if (thread || embedded) return router.push(back.split("?")[0] + "?topic=" + encodeURIComponent(value))
    setTopic(topic === value ? "" : value)
  }
  const reset = () => { setTopic(""); setQuery(""); setQ(""); setTab("latest") }
  useEffect(() => {
    const timer = setTimeout(() => setQ(query.trim()), 320)
    return () => clearTimeout(timer)
  }, [query])
  const content = <section id="discussion" aria-label={company ? company.name + "社区" : "职场社区"} className={panel + " min-w-0 scroll-mt-20 overflow-hidden"}>
    {embedded && <div className="flex items-center justify-between gap-2 px-4 pt-4 sm:px-6">
      <h2 className="text-lg font-bold">{company?.name}社区</h2><Link href={back} className="inline-flex min-h-11 shrink-0 items-center text-sm font-semibold text-primary-deep">进入社区 →</Link></div>}
    {!thread && !embedded && <div className="flex items-center border-b border-border px-2 sm:px-4">
      <div className="flex flex-1 overflow-x-auto">{tabOptions.filter(([id]) => !company || id !== "following").map(([id, name]) =>
        <button key={id} className="min-h-14 flex-1 shrink-0 border-b-2 border-transparent px-2 text-sm font-semibold whitespace-nowrap text-muted-foreground aria-pressed:border-primary aria-pressed:text-foreground"
          aria-pressed={tab === id} onClick={() => {
            if (!viewer && !["latest", "popular"].includes(id)) return router.push(withNext("/login", back))
            setTab(id)
          }}>{name}</button>)}</div>
      <button aria-label="刷新帖子" className={iconButton} onClick={() => void feed.refetch()}><RefreshCw className={"size-4 " + (feed.isFetching ? "animate-spin" : "")} /></button>
    </div>}
    {!thread && <Composer board={board} topic={topic} posted={reset} />}
    {!embedded && !thread && <div className="flex gap-2 overflow-x-auto border-b border-border px-4 py-2 lg:hidden">
      {topics.map(t => <button key={t} className="min-h-10 shrink-0 rounded-full bg-muted px-3 text-sm aria-pressed:bg-primary-tint aria-pressed:text-primary" aria-pressed={t === topic} onClick={() => choose(t)}>#{t}</button>)}
    </div>}
    {topic && <button onClick={() => setTopic("")} className="mx-4 my-2 inline-flex min-h-10 items-center gap-2 rounded-full bg-primary-tint px-4 text-sm text-primary-deep">#{topic}<X className="size-4" /></button>}
    {(loading && !feed.data) || feed.isPending ? <p role="status" className="p-6 text-sm text-muted-foreground">正在加载讨论…</p> :
      feed.isSuccess && !feed.items.length && <div className="p-8 text-center">
        <MessagesSquare className="mx-auto mb-3 size-7 text-primary" />
        <p className="text-sm leading-6 text-muted-foreground">{thread ? "帖子已删除或不可见" : q || topic ? "没有符合条件的帖子" :
          tab === "saved" ? "还没有收藏帖子" : tab === "following" ? "收藏公司后，在这里查看它们的最新讨论。" :
          tab === "mine" ? "你还没有发帖" : "还没有讨论。你想了解这里的工作节奏，还是团队氛围？"}</p>
        {tab === "following" && <Link className="mt-3 block text-sm font-semibold text-primary" href="/companies">去公司库看看 →</Link>}
      </div>}
    {(embedded ? feed.items.slice(0, 3) : feed.items).map(item =>
      <Post item={item} board={board} key={item.id} expanded={!!thread} chooseTopic={choose} />)}
    {embedded ? <Link href={back} className="flex min-h-14 items-center justify-center text-sm font-semibold text-primary-deep hover:underline">查看全部讨论 →</Link> : <More query={feed} />}
  </section>
  if (embedded) return content
  return <div className="min-h-screen bg-muted/50 pb-16">
    <div className="mx-auto max-w-page px-3 py-5 sm:px-8 sm:py-8">
      <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {company && <CompanyLogo name={company.name} website={company.website} logoUrl={company.logoUrl} large />}
          <div><h1 className="text-2xl font-bold sm:text-3xl">{company ? company.name + "社区" : thread ? "帖子详情" : "职场社区"}</h1>
            {company && <Link href={"/company/" + company.id} className="mt-1 block text-sm text-primary-deep hover:underline">查看公司主页 →</Link>}</div>
        </div>
        {company && <SaveCompany id={company.id} name={company.name} showLabel />}
        {!thread && <label className="inline-flex h-11 w-full items-center gap-2 rounded-full border border-border bg-card px-4 sm:w-72">
          <Search className="size-4 text-muted-foreground" />
          <input aria-label="搜索帖子" type="search" maxLength={100} className="min-w-0 flex-1 bg-transparent text-sm outline-none"
            placeholder="搜索帖子、公司或话题" value={query} onChange={e => setQuery(e.target.value)} />
        </label>}
        {thread && <Link className="py-3 text-sm font-semibold text-primary-deep" href="/community">返回社区</Link>}
      </header>
      <div className="grid items-start gap-5 lg:grid-cols-[180px_minmax(0,1fr)_250px] xl:grid-cols-[200px_minmax(0,1fr)_280px] xl:gap-7">
        <aside className="sticky top-24 hidden lg:block">
          <Link className="flex min-h-12 items-center gap-3 px-3 text-sm font-bold hover:text-primary" href="/community"><House className="size-5" />{audience}</Link>
          <h2 className="mt-3 border-t border-border px-3 pt-5 pb-2 text-xs font-semibold text-muted-foreground">浏览话题</h2>
          {topics.map(t => <button key={t} aria-pressed={topic === t} onClick={() => choose(t)}
            className="flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-medium hover:bg-muted aria-pressed:bg-primary-tint aria-pressed:text-primary-deep">
            <Hash className="size-[18px] text-muted-foreground" />{t}</button>)}
          <WebButton className="mt-5 w-full rounded-full" onClick={() => {
            if (thread) return router.push("/community")
            if (!viewer) return router.push(withNext("/login", back))
            document.getElementById("compose-post")?.focus()
          }}><PenLine className="size-4" />发帖</WebButton>
        </aside>
        {content}
        <aside className="space-y-5">
          <section className={panel + " p-5"}>
            <h2 className="mb-3 flex items-center gap-2 text-base font-bold"><Building2 className="size-5 text-primary" />{company ? "公司入口" : "发现公司社区"}</h2>
            {company ? <>
              <Link className="flex min-h-11 items-center text-sm text-primary-deep" href={"/company/" + company.id + "/ratings"}>给这家公司打分 →</Link>
              <Link className="flex min-h-11 items-center text-sm text-primary-deep" href="/community">回到全站社区 →</Link>
            </> : <CompanyPicker onPick={item => router.push("/company/" + item.id + "/community")} />}
            <Link className="mt-3 flex min-h-11 items-center gap-2 text-sm font-medium hover:text-primary" href={"/community/reviews" + (company ? "?companyId=" + company.id : "")}><MessageCircle className="size-4" />浏览长评价与追问 →</Link>
          </section>
          <section className="rounded-2xl bg-primary-tint p-6">
            <div className="mb-3 flex gap-1 text-primary">{[1,2,3,4,5].map(n => <Star className="size-5 fill-current" key={n} />)}</div>
            <h2 className="text-lg font-bold">给我的公司打分</h2>
            <p className="my-2 text-sm leading-6 text-muted-foreground">从薪酬到成长空间，用五个维度分享你的真实感受。</p>
            <Link className="inline-flex min-h-11 items-center text-sm font-bold text-primary-deep hover:underline" href={company ? "/company/" + company.id + "/ratings" : "/rate"}>匿名打分 →</Link>
          </section>
          <p className="flex items-start gap-2 px-2 text-xs leading-5 text-muted-foreground"><ShieldCheck className="size-4 shrink-0" />公司社区的帖子也会出现在全站。分享经历时，请隐去个人身份信息。</p>
        </aside>
      </div>
    </div>
  </div>
}
