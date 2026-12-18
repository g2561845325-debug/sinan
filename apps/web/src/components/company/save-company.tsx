"use client"

import { Bookmark, Loader2 } from "lucide-react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

import { useAuth } from "@/lib/auth-context"
import { withNext } from "@/lib/navigation"

type Favorite = { companyId: string; companyName: string; createdAt: string }

export function SaveCompany({ id, name, showLabel = false }: { id: string; name: string; showLabel?: boolean }) {
  const { user, loading, refresh } = useAuth()
  const router = useRouter()
  const client = useQueryClient()
  const queryKey = ["favorites", user?.id]
  const list = useQuery<Favorite[]>({
    queryKey, enabled: Boolean(user),
    queryFn: async ({ signal }) => {
      const response = await fetch("/api/me/favorites", { signal })
      if (!response.ok) throw new Error()
      return response.json()
    },
  })
  const saved = Boolean(list.data?.some(item => item.companyId === id))
  const signIn = () => router.push(withNext("/login", "/company/" + id))
  const update = useMutation({
    mutationFn: async () => {
      const response = await fetch("/api/me/favorites", {
        method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ companyId: id, saved: !saved }),
      })
      if (response.status === 401) {
        await refresh()
        signIn()
        return
      }
      if (!response.ok) throw new Error()
      return response.json() as Promise<{ saved: boolean }>
    },
    onSuccess: async result => {
      if (!result) return
      await client.invalidateQueries({ queryKey })
      toast.success(result.saved ? "已加入我的收藏" : "已取消收藏")
    },
    onError: () => toast.error("收藏失败，请稍后再试"),
  })
  const label = saved ? "取消收藏" : "收藏"
  return <button type="button" aria-pressed={saved} aria-label={label + name} title={label}
    disabled={loading || Boolean(user && list.isPending) || update.isPending}
    onClick={() => {
      if (!user) return signIn()
      if (list.isError) {
        void list.refetch()
        toast.error("收藏列表加载失败，正在重试")
        return
      }
      update.mutate()
    }}
    className="relative inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-lg text-sm font-medium text-muted-foreground hover:bg-primary-tint hover:text-primary aria-pressed:text-primary">
    {update.isPending ? <Loader2 className="size-5 animate-spin" /> : <Bookmark className="size-5" strokeWidth={1.8} fill={saved ? "currentColor" : "none"} />}
    {showLabel ? label : null}
  </button>
}
