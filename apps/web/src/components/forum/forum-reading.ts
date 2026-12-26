"use client"

import { useEffect } from "react"
import { useQueryClient, type QueryClient } from "@tanstack/react-query"
import { threadHref } from "./forum-path"

// Keep one short-lived reading position in this tab. The auth provider clears
// the QueryClient on account changes. No post text, replies or drafts are cached.
const key = ["forum-reading-position"]
function historyEntry() {
  if (typeof window === "undefined") return
  // Older mobile browsers can still match the source path and feed filters.
  const browser = window as Window & { navigation?: { currentEntry?: { key: string } | null } }
  return browser.navigation?.currentEntry?.key ?? window.location.pathname
}

type Position = {
  postId: string
  owner?: string
  href: string
  entry?: string
  top: number
  depth: number
  expanded: boolean
  returning: boolean
}

export function rememberPost(client: QueryClient, owner: string | undefined, postId: string,
  href: string, pages: number, expanded: boolean) {
  const link = document.getElementById("forum-post-" + postId)
  if (!link) return
  client.setQueryData<Position>(key, {
    postId, owner, href, entry: historyEntry(), top: link.getBoundingClientRect().top,
    depth: Math.min(4, pages), expanded, returning: false,
  })
}

// Arm the source only once the matching detail mounted. Browser Back reuses
// the original history entry. The in-page link creates a new one instead.
export function useThreadReturn(postId: string, back: string, inline: boolean) {
  const client = useQueryClient()
  const href = threadHref(postId, back)
  useEffect(() => {
    if (inline) return
    const saved = client.getQueryData<Position>(key)
    if (saved?.href === href && !saved.returning) {
      client.setQueryData<Position>(key, { ...saved, returning: true })
    }
  }, [client, href, inline])
  return () => {
    const saved = client.getQueryData<Position>(key)
    if (saved?.href === href) {
      client.setQueryData<Position>(key, { ...saved, returning: true, entry: undefined })
    }
  }
}

type PageState = {
  isFetching: boolean; isError: boolean; hasNextPage: boolean
  data?: { pages: unknown[] }
  fetchNextPage: (options: { cancelRefetch: boolean }) => Promise<unknown>
}

export function useReadingReturn(feed: string, owner: string | undefined, ready: boolean, posts: PageState) {
  const client = useQueryClient()
  const candidate = client.getQueryData<Position>(key)
  const saved = ready && candidate?.returning && candidate.owner === owner &&
    (!candidate.entry || candidate.entry === historyEntry()) &&
    threadHref(candidate.postId, feed) === candidate.href ? candidate : undefined
  const { isFetching, isError, hasNextPage, fetchNextPage } = posts
  const pages = posts.data?.pages.length ?? 0

  useEffect(() => {
    if (!saved) return
    const cancel = () => {
      if (client.getQueryData(key) === saved) client.removeQueries({ queryKey: key, exact: true })
    }
    // Browser scroll restoration may run while the list is still empty.
    // Only direct interaction should override the requested position.
    const events = ["pointerdown", "touchmove", "wheel", "keydown"] as const
    events.forEach(event => window.addEventListener(event, cancel, { passive: true }))
    return () => events.forEach(event => window.removeEventListener(event, cancel))
  }, [client, saved])

  useEffect(() => {
    if (!saved || isFetching || isError || !pages || client.getQueryData(key) !== saved) return
    if (pages < saved.depth && hasNextPage) {
      void fetchNextPage({ cancelRefetch: false })
      return
    }
    const frame = requestAnimationFrame(() => {
      if (client.getQueryData(key) !== saved) return
      client.removeQueries({ queryKey: key, exact: true })
      const link = document.getElementById("forum-post-" + saved.postId)
      if (!link) return
      link.focus({ preventScroll: true })
      const top = Math.max(68, Math.min(saved.top, window.innerHeight - 152))
      window.scrollBy({ top: link.getBoundingClientRect().top - top, behavior: "instant" })
    })
    return () => cancelAnimationFrame(frame)
  }, [client, saved, pages, isFetching, isError, hasNextPage, fetchNextPage])

  return saved?.expanded ? saved.postId : undefined
}
