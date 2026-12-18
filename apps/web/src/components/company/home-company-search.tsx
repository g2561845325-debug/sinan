import Link from "next/link"
import { Search, TrendingUp } from "lucide-react"
import { WebButton } from "@/components/ui/web-button"

export function HomeCompanySearch() {
  return (
    <>
      <form role="search" action="/companies" method="get"
        className="discovery-search mt-6 flex w-full items-center gap-2 rounded-xl border bg-card p-1.5 focus-within:ring-2 focus-within:ring-primary">
        <Search className="ml-2 size-5 shrink-0 text-muted-foreground sm:ml-3" aria-hidden />
        <label htmlFor="home-company-search" className="sr-only">公司名称</label>
        <input id="home-company-search" type="search" name="q" maxLength={160} placeholder="搜索公司名、品牌或股票代码"
          className="h-11 min-w-0 flex-1 border-0 bg-transparent px-1 text-sm outline-none placeholder:text-muted-foreground sm:text-base" />
        <WebButton type="submit" className="shrink-0 px-5 text-base sm:h-12 sm:px-8">搜索</WebButton>
      </form>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 text-[13px] text-muted-foreground sm:gap-x-5 sm:text-sm">
        <span className="inline-flex items-center gap-1.5"><TrendingUp className="size-4" />试试搜索</span>
        {["字节跳动", "腾讯", "小红书", "华为"].map(term =>
          <Link key={term} href={"/companies?q=" + encodeURIComponent(term)} className="inline-flex min-h-11 items-center text-foreground/80 hover:text-primary hover:underline">{term}</Link>
        )}
      </div>
    </>
  )
}
