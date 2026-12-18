"use client"

import { useSyncExternalStore } from "react"
import { toast } from "sonner"

const key = "zaichang:community:saved:v1"

function read() {
  try { return localStorage.getItem(key) ?? "" }
  catch { return "" }
}

function subscribe(update: () => void) {
  window.addEventListener("storage", update)
  window.addEventListener(key, update)
  return () => {
    window.removeEventListener("storage", update)
    window.removeEventListener(key, update)
  }
}

// Store only public IDs. Never cache the text of posts which may later be withdrawn.
export function useSavedDiscussions() {
  return useSyncExternalStore(subscribe, read, () => "").split(",").filter(Boolean)
}

export function toggleSaved(id: string) {
  const ids = new Set(read().split(",").filter(Boolean))
  const remove = ids.delete(id)
  if (!remove) ids.add(id)
  try {
    localStorage.setItem(key, [...ids].join(","))
    window.dispatchEvent(new Event(key))
    toast.success(remove ? "已取消收藏" : "已收藏到此浏览器")
  } catch {
    toast.error("浏览器无法保存收藏")
  }
}
