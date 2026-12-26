"use client"
import { useEffect, useState } from "react"
import { useSearchParams } from "next/navigation"
import { useQueryClient } from "@tanstack/react-query"
import { withNext } from "@/lib/navigation"
import type { ZodType } from "zod"

// Only move a guest draft across an explicit sign-in in this tab. No user text in URLs.
const slot = "zaichang:forum:sign-in"

export function useGuestDraft<T>(scope: string, schema: ZodType<T>, signedIn: boolean) {
  const client = useQueryClient()
  const params = useSearchParams()
  // Sign-in, registration and logout clear this cache. Only a guest returning
  // to this same form without changing accounts can use the cancellation key.
  const cancelKey = () => [slot, scope, location.pathname, location.search]
  const [draft] = useState<T | undefined>(() => {
    if (typeof window === "undefined") return
    try {
      const nonce = signedIn ? params.get("draft") : client.getQueryData<string>(cancelKey())
      if (!nonce) return
      const stored = JSON.parse(sessionStorage.getItem(slot) ?? "null")
      if (stored?.scope !== scope || stored.nonce !== nonce || stored.until <= Date.now()) return
      return schema.parse(stored.value)
    } catch { return }
  })
  useEffect(() => {
    if (!draft) return
    client.removeQueries({ queryKey: [slot] })
    try { sessionStorage.removeItem(slot) } catch { /* Storage may be disabled. */ }
  }, [client, draft])

  function continueAfterLogin(path: string, value: T) {
    const nonce = crypto.randomUUID()
    const params = new URL(path, location.origin)
    params.searchParams.set("draft", nonce)
    sessionStorage.setItem(slot, JSON.stringify({ nonce, scope, value, until: Date.now() + 30 * 60_000 }))
    client.setQueryData(cancelKey(), nonce)
    return withNext("/login", params.pathname + params.search)
  }
  return { draft, continueAfterLogin }
}
