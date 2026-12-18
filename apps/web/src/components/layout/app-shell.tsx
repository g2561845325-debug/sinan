"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { CircleUserRound, Star } from "lucide-react"

import { WebButton } from "@/components/ui/web-button"
import { WebNav, type WebNavLink } from "@/components/ui/web-nav"
import { useAuth } from "@/lib/auth-context"
import { withNext } from "@/lib/navigation"
import { isPulseEnabled } from "@/lib/pulse-feature"

const primaryLinks = [
  { href: "/", label: "首页" },
  { href: "/companies", label: "公司库" },
  { href: "/community", label: "职场社区" },
  { href: "/research", label: "公司研究" },
  { href: "/pulse", label: "Pulse" },
]

const pulseEnabled = isPulseEnabled({
  NEXT_PUBLIC_APP_ENV: process.env.NEXT_PUBLIC_APP_ENV,
  NEXT_PUBLIC_PULSE_ENABLED: process.env.NEXT_PUBLIC_PULSE_ENABLED,
})

function MainNav() {
  const pathname = usePathname()
  const { user } = useAuth()
  const isAuthRoute = pathname === "/recover" || pathname === "/login" || pathname === "/register" || pathname.startsWith("/invite/")
  const links: WebNavLink[] = primaryLinks
    .filter(({ href }) => (pulseEnabled || href !== "/pulse"))
    .map(link => ({
      ...link, active: pathname === link.href || pathname.startsWith(link.href + "/") ||
        (link.href === "/companies" && (pathname.startsWith("/company/") || pathname === "/search")),
    }))
  const fromHere = (page: string) => pathname === "/" ? page : withNext(page, pathname)

  return (
    <WebNav
      links={links}
      searchHref={pathname === "/" || isAuthRoute ? null : "/search"}
      rightSlot={!isAuthRoute && <>
        <Link href="/rate" className="mr-2 hidden min-h-11 items-center gap-2 rounded-full bg-primary-tint px-4 text-sm font-semibold text-primary-deep hover:underline sm:inline-flex">
          <Star className="size-[17px] fill-current" />给公司打分
        </Link>
        <span className="mr-3 hidden h-5 w-px bg-border sm:block" />
        {user ? (
          <WebButton asChild variant="secondary" className="border-transparent bg-primary-tint px-3 text-primary-deep" aria-label="我的账户">
            <Link href="/me"><CircleUserRound className="size-5" />我的</Link>
          </WebButton>
        ) : (
          <>
            <WebButton asChild variant="quiet" className="px-3 text-foreground">
              <Link href={fromHere("/login")}>登录</Link>
            </WebButton>
            <WebButton asChild className="px-5 sm:px-6">
              <Link href={fromHere("/register")}>注册</Link>
            </WebButton>
          </>
        )}
      </>}
    />
  )
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const icpFilingNumber = process.env.NEXT_PUBLIC_ICP_FILING_NUMBER

  return (
    <div className="min-h-screen bg-background text-foreground">
      <MainNav />
      <main>{children}</main>
      <footer className="border-t border-border">
        <div className="mx-auto flex w-full max-w-page flex-col gap-3 px-4 py-7 text-sm text-muted-foreground sm:px-8 md:flex-row md:items-center md:justify-between">
          <p>在场</p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
            <Link href="/legal/privacy" className="inline-flex min-h-11 items-center hover:text-foreground">隐私政策</Link>
            <Link href="/legal/terms" className="inline-flex min-h-11 items-center hover:text-foreground">用户协议</Link>
            <Link href="/settings/account" className="inline-flex min-h-11 items-center hover:text-foreground">账号与数据</Link>
            {icpFilingNumber ? (
              <a href="https://beian.miit.gov.cn/" target="_blank" rel="noreferrer" className="hover:text-foreground">{icpFilingNumber}</a>
            ) : null}
          </div>
        </div>
      </footer>
    </div>
  )
}
