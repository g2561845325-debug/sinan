"use client"

import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { toast } from "sonner"
import { commentPageSize, previewPage, type CommentOrder, type CommentPage, type CompanyComment } from "@/lib/company-comments"

export type Board = {
  companyId: string
  preview: boolean
  viewer?: string
}

function storageKey(companyId: string) {
  return "zaichang:company-comments:preview:" + companyId
}

function localPosts(companyId: string): CompanyComment[] {
  const raw = sessionStorage.getItem(storageKey(companyId))
  return raw ? JSON.parse(raw) : []
}

function endpoint(companyId: string) {
  return "/api/companies/" + encodeURIComponent(companyId) + "/comments"
}

function key({ companyId, preview, viewer }: Board) {
  return ["company-comments", companyId, preview ? "preview" : viewer ?? "guest"]
}

export function useComments(board: Board, parentId: string | null, order: CommentOrder) {
  const feed = useInfiniteQuery({
    queryKey: [...key(board), parentId, order],
    initialPageParam: 0,
    queryFn: async ({ pageParam, signal }): Promise<CommentPage> => {
      if (board.preview) return previewPage(localPosts(board.companyId), parentId, order, pageParam)
      const params = new URLSearchParams({ order, offset: String(pageParam) })
      if (parentId) params.set("parentId", parentId)
      const response = await fetch(endpoint(board.companyId) + "?" + params, { signal, cache: "no-store" })
      if (!response.ok) throw new Error("读取讨论失败")
      return response.json()
    },
    getNextPageParam: (last, pages) => {
      const offset = pages.length * commentPageSize
      return offset < last.total ? offset : undefined
    },
    retry: 1,
    gcTime: 0,
    refetchOnWindowFocus: true,
  })
  const items = feed.data?.pages.flatMap(page => page.items) ?? []
  return {
    ...feed,
    items: Array.from(new Map(items.map(item => [item.id, item])).values()),
    count: feed.data?.pages[0]?.total ?? 0,
  }
}

type Change = { parentId: string | null; content: string } | { id: string }

function updatePreview(companyId: string, change: Change) {
  const items = localPosts(companyId)
  if ("id" in change) {
    sessionStorage.setItem(storageKey(companyId), JSON.stringify(items.filter(item =>
      item.id !== change.id && item.parentId !== change.id)))
    return
  }
  if (change.parentId && !items.some(item => item.id === change.parentId && !item.parentId)) {
    throw new Error("原讨论已被撤回")
  }
  items.unshift({
    ...change, id: crypto.randomUUID(), createdAt: new Date().toISOString(),
    label: "匿名用户", verified: false, mine: true, pending: false, replyCount: 0,
  })
  sessionStorage.setItem(storageKey(companyId), JSON.stringify(items))
}

export function useCommentAction(board: Board) {
  const client = useQueryClient()
  const [busy, setBusy] = useState(false)

  async function apply(change: Change) {
    if (busy) return false
    setBusy(true)
    const removing = "id" in change
    try {
      if (board.preview) {
        updatePreview(board.companyId, change)
      } else {
        const response = await fetch(endpoint(board.companyId), {
          method: removing ? "DELETE" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(change),
        })
        if (!response.ok) {
          const error = await response.json().catch(() => null)
          toast.error(error?.error || "操作未完成，请重试")
          return false
        }
      }
      await client.invalidateQueries({ queryKey: key(board) })
      toast.success(removing ? "已撤回" : board.preview ? "已添加到本页预览" : "已提交，审核通过后公开")
      return true
    } catch {
      toast.error(board.preview ? "无法保存预览，请检查浏览器存储设置" : "网络连接异常，请重试")
      return false
    } finally {
      setBusy(false)
    }
  }

  return { apply, busy }
}
