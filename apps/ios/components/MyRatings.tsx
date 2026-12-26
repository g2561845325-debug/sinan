import { useState } from "react"
import { ActivityIndicator, Pressable, Text, View } from "react-native"
import { router } from "expo-router"
import { ChevronDown, ChevronRight, Star } from "lucide-react-native"
import type { MyRatingsPage } from "@sinan/shared"
import { getMyRatings } from "../lib/api"
import { useColors } from "./Appearance"
import { Action, useDirectoryStyles } from "./DirectoryUI"

export function MyRatings() {
  const S = useDirectoryStyles()
  const colors = useColors()
  const [open, setOpen] = useState(false)
  const [page, setPage] = useState<MyRatingsPage>()
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const Chevron = open ? ChevronDown : ChevronRight

  async function load() {
    if (busy) return
    setBusy(true)
    setFailed(false)
    try {
      const data = await getMyRatings(page?.nextCursor ?? undefined)
      const combined = [...(page?.ratings ?? []), ...data.ratings]
      setPage({ ratings: Array.from(new Map(combined.map(row => [row.companyId, row])).values()), nextCursor: data.nextCursor })
    } catch { setFailed(true) }
    finally { setBusy(false) }
  }

  return <View>
    <Pressable style={[S.row, { gap: 12, minHeight: 50 }]} accessibilityRole="button" aria-expanded={open} accessibilityState={{ expanded: open }}
      onPress={() => {
        if (!open && !page) void load()
        setOpen(!open)
      }}>
      <Star size={19} fill={colors.inkSoft} color={colors.inkSoft} />
      <Text style={[S.text, { color: colors.ink, flex: 1 }]}>我的打分</Text>
      <Chevron size={17} color={colors.muted} />
    </Pressable>
    {open && <View style={{ gap: 6, paddingBottom: 10 }}>
      <Text style={S.meta}>仅自己可见。点选公司可修改打分。</Text>
      {page?.ratings.map(item =>
        <Pressable key={item.companyId} accessibilityRole="link" onPress={() => router.push(`/company/${item.companyId}/ratings`)}
          style={[S.row, { minHeight: 56 }]}>
          <View style={{ flex: 1 }}>
            <Text style={S.emphasis} numberOfLines={1}>{item.companyName}</Text>
            <Text style={S.meta}>{new Date(item.updatedAt).toLocaleDateString("zh-CN")} 更新</Text>
          </View>
          <Text style={S.emphasis}>★ {item.stars} 星</Text>
          <ChevronRight size={17} color={colors.muted} />
        </Pressable>)}
      {page?.ratings.length === 0 && <Text style={S.text}>你还没有给公司打过分。</Text>}
      {busy ? <ActivityIndicator color={colors.muted} /> : (failed || page?.nextCursor) &&
        <Action label={failed ? "打分记录加载失败，点击重试" : "更多打分"} onPress={load} />}
    </View>}
  </View>
}
