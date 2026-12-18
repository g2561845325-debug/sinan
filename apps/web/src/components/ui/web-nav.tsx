"use client"

import Link from "next/link"
import { MessagesSquare, Menu, Search } from "lucide-react"
import type { ReactNode } from "react"

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { webButtonVariants } from "@/components/ui/web-button"
import { cn } from "@/lib/utils"

export type WebNavLink = { href: string; label: string; active?: boolean }

export function WebNav({
  brand = "在场",
  links = [],
  searchHref = "/search",
  rightSlot,
  className,
}: {
  brand?: string
  links?: WebNavLink[]
  searchHref?: string | null
  rightSlot?: ReactNode
  className?: string
}) {
  return (
    <header className={cn("web-nav", className)}>
      <div className="web-nav-inner">
        <Link href="/" className="web-brand" aria-label="返回在场首页">
          <span className="web-brand-mark" aria-hidden="true"><MessagesSquare className="size-[23px]" strokeWidth={2.4} /></span>
          <span>{brand}</span>
        </Link>

        <nav className="web-nav-links" aria-label="主导航">
          {links.map((link) => (
            <Link key={link.href} href={link.href} aria-current={link.active ? "page" : undefined} className={cn(link.active && "is-active")}>
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="web-nav-actions">
          {searchHref && <Link href={searchHref} aria-label="搜索公司" className="grid size-11 place-items-center rounded-full hover:bg-muted max-[360px]:hidden">
            <Search className="size-5" aria-hidden="true" />
          </Link>}
          {rightSlot}
          <DropdownMenu>
            <DropdownMenuTrigger
              className={cn(
                webButtonVariants({ variant: "quiet", size: "icon" }),
                "inline-flex lg:hidden",
              )}
              aria-label="打开菜单"
            >
              <Menu className="size-5" aria-hidden="true" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-40">
              {[...links, { href: "/rate", label: "给公司打分", active: false }, { href: "/submit/review", label: "写评价", active: false }].map((link) => (
                <DropdownMenuItem
                  key={link.href}
                  render={<Link href={link.href} aria-current={link.active ? "page" : undefined} />}
                  className={cn(
                    "min-h-11 px-3 py-2",
                    link.active ? "font-semibold text-primary-deep" : "text-foreground",
                  )}
                >
                  {link.label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  )
}
