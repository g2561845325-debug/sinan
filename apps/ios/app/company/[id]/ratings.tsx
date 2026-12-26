import { useCallback, useRef, useState } from "react"
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native"
import { router, useFocusEffect, useLocalSearchParams } from "expo-router"
import { Star } from "lucide-react-native"
import { useColors } from "../../../components/Appearance"
import { SolidTopbar } from "../../../components/SinanPrimitives"
import { Action, useDirectoryStyles } from "../../../components/DirectoryUI"
import { ApiError, SessionChangedError, companyRating, saveCompanyRating, getCompany, getSession, type EmployeeRating, type RatingResult } from "../../../lib/api"
import { createHistoryReturn } from "../../../lib/historyReturn"

const roles = [["current_employee","在职员工"], ["former_employee","前员工"], ["intern","实习生"]] as const
const metrics = [["pay_worth","薪酬值得"], ["growth","成长空间"], ["leader","直属领导"], ["overtime_truth","加班真实度"], ["promise_delivery","承诺兑现"]] as const
const empty = { pay_worth: 0, growth: 0, leader: 0, overtime_truth: 0, promise_delivery: 0 }

type Draft = {
  owner?: string
  role?: EmployeeRating["role"]
  stars: number
  scores: EmployeeRating["dimensions"]
  expires: number
}

type Choices = Pick<Draft, "role" | "stars" | "scores">
const guestReturn = createHistoryReturn<Choices & { companyId: string }>()

function Stars({ label, value, onChange, disabled }: { disabled: boolean; label: string; value: number; onChange: (v: number) => void }) {
  const colors = useColors()
  return <View style={{ flexDirection: "row" }}>
    {[1,2,3,4,5].map(n => <Pressable key={n} accessibilityRole="button" accessibilityLabel={label + " " + n + " 星"}
      disabled={disabled} aria-pressed={value === n} accessibilityState={{ selected: value === n, disabled }} onPress={() => onChange(n)}
      style={{ width: 44, height: 44, justifyContent: "center", alignItems: "center" }}>
      <Star size={28} color={n <= value ? colors.gold : colors.mutedLight} fill={n <= value ? colors.gold : "none"} />
    </Pressable>)}
  </View>
}

export default function RatingScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  return <Editor key={id} id={id} />
}

function Editor({ id }: { id: string }) {
  const S = useDirectoryStyles()
  const colors = useColors()
  const [name, setName] = useState("")
  const [account, setAccount] = useState<string>()
  const [data, setData] = useState<RatingResult>()
  const [role, setRole] = useState<EmployeeRating["role"]>()
  const [stars, setStars] = useState(0)
  const [scores, setScores] = useState(empty)
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState("")
  const [retry, setRetry] = useState(0)
  const scroll = useRef<ScrollView>(null)
  const draft = useRef<Draft | null>(null)
  const [pendingDraft, setPendingDraft] = useState<Draft | null>(null)
  function fill(value: Choices) {
    setRole(value.role)
    setStars(value.stars)
    setScores(value.scores)
  }

  useFocusEffect(useCallback(() => {
    let live = true
    setPendingDraft(null)
    setData(undefined)
    setError("")
    setSaved(false)
    Promise.all([getCompany(id), getSession(), companyRating(id)]).then(([company, user, result]) => {
      if (!live) return
      setName(company.shortName || company.name)
      setAccount(user?.id)
      setData(result)
      setRole(result.mine?.role)
      setStars(result.mine?.stars ?? 0)
      setScores(result.mine?.dimensions ?? empty)
      const previous = draft.current
      draft.current = null
      const returned = guestReturn.read()
      if (returned || user) guestReturn.clear()
      if (previous && previous.expires > Date.now()) {
        if (previous.owner === user?.id) fill(previous)
        else if (!previous.owner && user) setPendingDraft(previous)
      } else if (!user && !result.mine && returned?.companyId === id) {
        // Browser Back can remount the screen. Only restore a guest on the original history entry.
        fill(returned)
      }
    }).catch(() => { if (live) setError("暂时无法获取评分") })
    return () => { live = false }
  }, [id, retry]))

  const missing = metrics.filter(([key]) => !scores[key])
  const pending = [...(!role ? ["身份"] : []), ...(!stars ? ["总体评分"] : []), ...missing.map(([, label]) => label)]
  function login() {
    // Keep only this company's choices in memory during the login round trip.
    // Never put a role or score into the return URL or persistent storage.
    if (pending.length < 7) {
      draft.current = { owner: account, role, stars, scores, expires: Date.now() + 15 * 60_000 }
      if (account === undefined && !data?.mine) guestReturn.save({ companyId: id, role, stars, scores })
    }
    router.push({ pathname: "/login", params: { next: `/company/${id}/ratings` } })
  }
  async function save() {
    if (!account || !role || pending.length || pendingDraft) return
    if (busy) return
    setBusy(true)
    setError("")
    try {
      const result = await saveCompanyRating(id, { role, stars, dimensions: scores }, account)
      setData(result)
      setSaved(true)
      scroll.current?.scrollTo({ y: 0, animated: false })
    } catch (cause) {
      if (cause instanceof SessionChangedError) {
        setData(undefined)
        setError(cause.message)
      } else if (cause instanceof ApiError && cause.status === 401) login()
      else setError(cause instanceof Error ? cause.message : "提交未成功，请再试一次")
    } finally { setBusy(false) }
  }

  return <View style={S.screen}>
    <SolidTopbar title="公司评分" back />
    <ScrollView ref={scroll} contentContainerStyle={[S.body, { gap: 13 }]}>
      {!data && !!error && <Text accessibilityRole="alert" style={S.error}>{error}</Text>}
      {!data ? error ? <Action label="重试" onPress={() => setRetry(n => n+1)} /> : <ActivityIndicator color={colors.muted} /> : <>
        <Text style={S.title}>{name}</Text>
        <Text style={S.emphasis}>{data.summary.stars == null ? "暂无评分" :
          `★ ${data.summary.stars.toFixed(1)} / 5  ·  ${data.summary.count} 份评分${process.env.EXPO_PUBLIC_DEMO_RATINGS === "true" ? "（含示例）" : ""}`}</Text>
        {saved ? <View style={S.panel}>
          <Text style={S.name}>你的打分已计入</Text>
          <Text style={S.text}>你的总体评分为 {stars} 星。</Text>
          <Action label="去公司社区" active onPress={() => router.push({ pathname: "/community", params: { companyId: id, name } })} />
          <Action label="修改打分" onPress={() => setSaved(false)} />
        </View> : pendingDraft ? <View style={S.panel}>
          <Text style={S.name}>继续登录前的打分？</Text>
          <Text style={S.text}>恢复草稿后可继续编辑，提交后才会更新评分。</Text>
          <Action label="恢复草稿" active onPress={() => { fill(pendingDraft); setPendingDraft(null) }} />
          <Action label={data.mine ? "保留原打分" : "重新打分"} onPress={() => setPendingDraft(null)} />
        </View> : <>
          {!account && <View style={S.panel}>
            <Text style={S.text}>先选星级，登录后确认提交。每家公司只计一票，可随时修改。</Text>
            <Action label="登录后打分" active onPress={login} />
          </View>}
          <View style={S.row}>
            <Text style={S.name}>{data.mine ? "修改我的打分" : "给我的公司打分"}</Text>
            <Text style={S.meta}>已选 {7 - pending.length} / 7</Text>
          </View>
          <View style={[S.row, { gap: 4 }]}>
            {Array.from({ length: 7 }, (_, i) => <View key={i} style={{ flex: 1, height: 3, borderRadius: 2, backgroundColor: i < 7 - pending.length ? colors.primary : colors.border }} />)}
          </View>
          <View style={[S.row, { flexWrap: "wrap" }]}>
            {roles.map(([key, label]) => <Action key={key} disabled={busy} label={label} wide active={role === key}
              accessibilityState={{ selected: role === key }} onPress={() => setRole(key)} />)}
          </View>
          <View style={[S.panel, { alignItems: "center" }]}>
            <Text style={S.name}>总体评分{stars ? " · " + stars + " 星" : ""}</Text>
            <Stars disabled={busy} label="总体评分" value={stars} onChange={setStars} />
          </View>
          {metrics.map(([key,label]) => <View key={key} style={[S.row, { flexWrap: "wrap" }]}>
            <Text style={S.text}>{label}</Text>
            <Stars disabled={busy} label={label} value={scores[key]} onChange={n => setScores(prev => ({ ...prev, [key]: n }))} />
          </View>)}
          <Text style={S.meta}>只公开汇总结果，同一账号在同一家公司只计一次。</Text>
          {!!error && <Text accessibilityRole="alert" style={S.error}>{error}</Text>}
          {!!pending.length && <Text accessibilityLiveRegion="polite" style={S.meta}>还需选择{pending.slice(0, 2).join("、")}{pending.length > 2 ? "等 " + pending.length + " 项" : ""}</Text>}
          {account ? <Action active disabled={busy || !!pending.length} label={busy ? "提交中…" : data.mine ? "更新打分" : "提交打分"} onPress={save} />
            : <Action active label="登录并继续" onPress={login} />}
        </>}
      </>}
    </ScrollView>
  </View>
}
