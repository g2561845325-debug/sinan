import { useCallback, useEffect, useRef, useState } from "react"
import { ActivityIndicator, AppState, Keyboard, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native"
import { router, useFocusEffect, useLocalSearchParams } from "expo-router"
import { Check, CheckCircle2, ChevronDown, ShieldCheck } from "lucide-react-native"
import { themed, useColors } from "../components/Appearance"
import { Action, useDirectoryStyles } from "../components/DirectoryUI"
import { SolidInput } from "../components/SolidInput"
import { SolidTopbar } from "../components/SinanPrimitives"
import { ApiError, getCompany, getSession, onSignOut, searchCompanies, submitReview, type CompanyListItem } from "../lib/api"

const roles = {
  在职员工: "current_employee", 离职员工: "former_employee", 面试者: "interviewee", 实习生: "intern", "外包 / 派遣": "contractor",
}
type Role = keyof typeof roles
const dimensions = [
  ["salaryScore", "薪资兑现", "pay_worth"],
  ["workLifeBalanceScore", "工作生活平衡", "overtime_truth"],
  ["managementClarityScore", "管理水平", "leader"],
  ["growthScore", "成长空间", "growth"],
  ["collaborationScore", "团队氛围"],
  ["stabilityScore", "稳定性"],
  ["integrityScore", "诚信度", "promise_delivery"],
] as const
type Scores = Partial<Record<typeof dimensions[number][0], number>>
const tags = [
  "成长快", "项目含金量高", "流程清晰", "导师投入", "福利实在", "加班波动",
  "跨部门成本", "管理混乱", "承诺不一致", "新人友好", "节奏密集", "技术氛围好",
]
const checks = [
  "没有出现真实姓名", "没有出现手机号、邮箱或住址", "没有出现直属领导姓名",
  "没有上传公司内部文件或截图", "没有泄露商业秘密或客户信息", "内容基于我的真实经历或合理主观感受",
]
const steps = ["公司与身份", "工作评分", "真实体验", "发布前确认"]
const emptyDraft = {
  role: undefined as Role | undefined, jobTitle: "", score: undefined as number | undefined,
  scores: {} as Scores, title: "", content: "", tags: [] as string[], salary: "",
}
type Draft = typeof emptyDraft

function messageFor(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 403 || error.status === 404) return "该公司目前无法评价，请返回第一步确认公司。"
    if (error.status === 400) return "请检查短评、正文和岗位，去掉个人信息或不适合公开的内容。"
    if (error.status === 429) return "提交过于频繁，请稍后再试。内容暂留在本页。"
    if (/[一-鿿]/.test(error.message)) return error.message
  }
  return "评价提交失败，请检查网络后重试。"
}

export default function SubmitScreen() {
  const S = useDirectoryStyles()
  const colors = useColors()
  const params = useLocalSearchParams<{ companyId?: string; name?: string; companyName?: string }>()
  const companyId = typeof params.companyId === "string" ? params.companyId : ""
  const initialQuery = params.name || params.companyName || ""
  const next = companyId ? "/submit?companyId=" + encodeURIComponent(companyId) : "/submit"
  const [gate, setGate] = useState<"checking" | "ready" | "failed">("checking")
  const [owner, setOwner] = useState<string>()
  const [retry, setRetry] = useState(0)
  const recheck = useCallback(() => { setGate("checking"); setRetry(n => n + 1) }, [])

  // Keep a brief grace period for an expired session. An explicit sign-out
  // removes the editor straight away, even if the tab is not on screen.
  useEffect(() => onSignOut(() => { setOwner(undefined); setGate("checking") }), [])
  useEffect(() => {
    if (!owner || gate === "ready") return
    const timer = setTimeout(() => setOwner(undefined), 15 * 60_000)
    return () => clearTimeout(timer)
  }, [owner, gate])

  // Tabs remain mounted when a user leaves to change accounts. Hide the form on
  // blur, then reveal the in-memory draft only after verifying the same owner.
  useFocusEffect(useCallback(() => {
    let revision = 0
    const check = async () => {
      const current = ++revision
      setGate("checking")
      try {
        const user = await getSession()
        if (current !== revision) return
        if (!user) {
          router.replace({ pathname: "/login", params: { next } })
          return
        }
        setOwner(user.id)
        setGate("ready")
      } catch {
        if (current === revision) setGate("failed")
      }
    }
    void check()
    const subscription = AppState.addEventListener("change", state => {
      if (state === "active") void check()
      else if (state === "background") { ++revision; setGate("checking") }
    })
    if (Platform.OS === "web") window.addEventListener("storage", check)
    return () => {
      ++revision
      setGate("checking")
      subscription.remove()
      if (Platform.OS === "web") window.removeEventListener("storage", check)
    }
  }, [next, retry]))

  return <View style={S.screen}>
    {gate !== "ready" && <>
      <SolidTopbar title="写匿名评价" back />
      <View style={S.body}>
        {gate === "failed" ? <>
          <Text accessibilityRole="alert" style={S.error}>暂时无法确认登录状态，请检查网络。</Text>
          <Action label="重新加载" onPress={recheck} />
        </> : <ActivityIndicator color={colors.muted} accessibilityLabel="正在确认登录状态" />}
      </View>
    </>}
    {owner && <ReviewForm key={JSON.stringify([owner, companyId, initialQuery])} owner={owner}
      companyId={companyId} initialQuery={initialQuery} active={gate === "ready"} recheck={recheck} />}
  </View>
}

function ReviewForm({ owner, companyId, initialQuery, active, recheck }: {
  owner: string; companyId: string; initialQuery: string; active: boolean; recheck: () => void
}) {
  const S = useDirectoryStyles()
  const styles = useStyles()
  const colors = useColors()
  const scroll = useRef<ScrollView>(null)
  const locked = useRef(false)
  const [step, setStep] = useState(0)
  const [query, setQuery] = useState(initialQuery)
  const [target, setTarget] = useState(companyId)
  const [company, setCompany] = useState<CompanyListItem>()
  const [results, setResults] = useState<CompanyListItem[]>()
  const [searchError, setSearchError] = useState(false)
  const [retry, setRetry] = useState(0)
  const [changing, setChanging] = useState(false)
  const [draft, setDraft] = useState(emptyDraft)
  const [checked, setChecked] = useState<boolean[]>([])
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const { role, jobTitle, score, scores, content, title, salary } = draft
  const ready = company?.reviewStatus === "reviewable" && role !== undefined
  const validText = title.trim().length >= 2 && content.trim().length >= 20
  const safe = checks.every((_, i) => checked[i])
  const canContinue = [ready, score !== undefined, validText, safe][step]

  useEffect(() => {
    if (!active || company) return
    let live = true
    setSearchError(false)
    setResults(undefined)
    const timer = setTimeout(async () => {
      try {
        if (target) {
          const item = await getCompany(target)
          if (live) setCompany(item)
        } else {
          const items = await searchCompanies(query)
          if (live) setResults(items.slice(0, query.trim() ? 8 : 4))
        }
      } catch { if (live) setSearchError(true) }
    }, target || !query.trim() ? 0 : 280)
    return () => { live = false; clearTimeout(timer) }
  }, [target, company, query, retry, active])

  function update(values: Partial<Draft>) {
    setDraft(current => ({ ...current, ...values }))
    setChecked([])
    setError("")
  }
  function go(index: number) {
    Keyboard.dismiss()
    setStep(index)
    setError("")
    scroll.current?.scrollTo({ y: 0, animated: false })
  }
  function changeCompany() {
    setQuery("")
    setTarget("")
    setResults(undefined)
    setCompany(undefined)
    setChanging(false)
    setDraft(emptyDraft)
    setChecked([])
    setSent(false)
    go(0)
  }
  async function send() {
    if (locked.current || !company || !ready || !role || score === undefined || !validText || !safe) return
    locked.current = true
    setBusy(true)
    setError("")
    const ratingDimensions: Parameters<typeof submitReview>[0]["ratingDimensions"] = {}
    for (const [key, , metric] of dimensions) {
      const value = scores[key]
      if (metric && value !== undefined) ratingDimensions[metric] = Math.max(1, Math.round(value / 2))
    }
    try {
      await submitReview({
        companyId: company.id, authorRole: roles[role], title: title.trim(), content: content.trim(),
        directionScore: score, jobTitle: jobTitle.trim(), city: company.city, employmentStatus: role,
        recommendToJoin: score >= 7, ratingDimensions,
        questionnaire: { ...scores, tags: draft.tags, salaryRange: salary.trim() || null },
      }, owner)
      setSent(true)
      setDraft(emptyDraft)
      setChecked([])
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 401) {
        setError("本次评价尚未提交，请确认内容后重试。")
        recheck()
      } else setError(messageFor(cause))
    } finally {
      locked.current = false
      setBusy(false)
    }
  }
  if (!active) return null
  if (sent && company) return <>
    <SolidTopbar back title="匿名评价" />
    <View style={S.body}>
      <CheckCircle2 color={colors.primary} size={38} />
      <Text accessibilityRole="header" style={S.title}>评价已提交，等待审核</Text>
      <Text style={S.text}>你对{company.name}的评价通过审核后才会公开。</Text>
      <Action label="查看公司" active onPress={() => router.replace(`/company/${company.id}`)} />
      <Action label="评价其他公司" onPress={changeCompany} />
    </View>
  </>
  return <>
    <SolidTopbar title="写匿名评价" back right={<Text style={S.meta}>第 {step + 1} / {steps.length} 步</Text>} />
    <ScrollView ref={scroll} style={S.screen} contentContainerStyle={S.body}
      automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
      <View style={S.row} accessibilityRole="progressbar" accessibilityValue={{ min: 1, now: step + 1, max: steps.length }}>
        {steps.map((name, i) => <View key={name} style={[styles.progress, i <= step && { backgroundColor: colors.primary }]} />)}
      </View>
      <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={S.title}>{steps[step]}</Text>
      {step === 0 && <>
        {company ? <View style={S.card}>
          <Text style={S.name}>{company.name}</Text>
          <Text style={S.meta}>{[company.industry, company.city].filter(Boolean).join(" · ")}</Text>
          {company.reviewStatus !== "reviewable" && <Text style={S.error}>暂未开放长评价，请选择其他公司。</Text>}
          {changing ? <>
            <Text style={S.text}>更换公司会清空当前评价，确定更换吗？</Text>
            <View style={[S.row, styles.wrap]}>
              <Action label="保留评价" onPress={() => setChanging(false)} />
              <Action label="确认更换" onPress={changeCompany} />
            </View>
          </> : <Action label="更换公司" onPress={() => draft === emptyDraft ? changeCompany() : setChanging(true)} />}
        </View> : <>
          {!target && <SolidInput accessibilityLabel="搜索公司" placeholder="输入公司名称、品牌或股票代码" value={query}
            maxLength={80} style={S.input} onChangeText={value => { setResults(undefined); setQuery(value) }} testID="submit-company-input" />}
          {searchError ? <>
            <Text accessibilityRole="alert" style={S.error}>无法加载公司，请重试或换个关键词。</Text>
            <Action label="重新加载" onPress={() => setRetry(n => n + 1)} />
            {!!target && <Action label="搜索其他公司" onPress={changeCompany} />}
          </> : !results ? <ActivityIndicator accessibilityLabel="正在查找公司" color={colors.muted} /> :
            !results.length ? <Text style={S.meta}>没有匹配的公司。试试公司全名、简称或股票代码。</Text> :
              <View style={S.card}>{results.map(item => <Pressable key={item.id} accessibilityRole="button"
                testID={`submit-company-option-${item.id}`} onPress={() => { Keyboard.dismiss(); setCompany(item) }} style={styles.option}>
                <Text style={S.name}>{item.name}</Text>
                <Text style={S.meta}>{[item.industry, item.city].filter(Boolean).join(" · ")}</Text>
              </Pressable>)}</View>}
        </>}
        {company?.reviewStatus === "reviewable" && !changing && <>
          <Text style={S.name}>你与这家公司的关系</Text>
          <View style={styles.choices}>
            {(Object.keys(roles) as Role[]).map(item => <Action key={item} label={item} active={role === item}
              accessibilityState={{ selected: role === item }} onPress={() => update({ role: item })} testID={`submit-relation-${item}`} />)}
          </View>
          <Text style={S.name}>岗位（选填）</Text>
          <SolidInput value={jobTitle} onChangeText={value => update({ jobTitle: value })} maxLength={120} style={S.input}
            accessibilityLabel="岗位" placeholder="例如前端工程师" testID="submit-role-input" />
          <Text style={S.meta}>岗位会随评价公开。建议只写岗位类别，避免透露具体团队或项目。</Text>
        </>}
      </>}
      {step === 1 && <>
        <View style={S.card}>
          <Text style={S.name}>方向分 · 满分 10 分</Text>
          <Text style={S.meta}>与五星打分分开统计。7 分及以上代表推荐加入。</Text>
          <Numbers label="方向分" value={score} onChange={value => update({ score: value })} prefix="submit-overall-score" />
        </View>
        <Text style={S.name}>分项评价（选填）</Text>
        <Text style={S.meta}>只评你了解的方面，未评分的项目不会计入统计。</Text>
        <Dimensions scores={scores} onChange={values => update({ scores: values })} />
      </>}
      {step === 2 && <>
        <Text style={S.name}>一句话短评</Text>
        <SolidInput accessibilityLabel="一句话短评" value={title} maxLength={80} onChangeText={value => update({ title: value })}
          style={S.input} placeholder="这家公司适合怎样的人？" testID="submit-short-input" />
        <Text style={S.meta}>至少 2 字 · {title.trim().length} / 80</Text>
        <Text style={S.name}>工作或面试经历</Text>
        <SolidInput accessibilityLabel="真实体验" multiline value={content} maxLength={3000} onChangeText={value => update({ content: value })}
          style={[S.input, styles.textarea]} placeholder="写一件亲身经历，以及它对你的影响。" testID="submit-content-input" />
        <Text style={S.meta}>至少 20 字 · {content.trim().length} / 3000</Text>
        <Text style={S.name}>印象标签（选填，最多 8 个）</Text>
        <View style={styles.choices}>
          {tags.map(tag => {
            const selected = draft.tags.includes(tag)
            return <Action key={tag} label={tag} accessibilityState={{ selected }} active={selected} disabled={!selected && draft.tags.length >= 8}
              onPress={() => update({ tags: selected ? draft.tags.filter(item => item !== tag) : [...draft.tags, tag] })} testID={`submit-tag-${tag}`} />
          })}
        </View>
        <Text style={S.name}>薪资区间（选填）</Text>
        <SolidInput accessibilityLabel="薪资区间" value={salary} maxLength={120} style={S.input}
          onChangeText={value => update({ salary: value })} placeholder="例如 15k–20k，避免填写精确数额" testID="submit-tags-salary-input" />
      </>}
      {step === 3 && <>
        <View style={S.card}>
          <Text style={S.name}>{company?.name} · {score} / 10</Text>
          <Text style={S.meta}>{[role, jobTitle.trim(), salary.trim()].filter(Boolean).join(" · ")}</Text>
          <Text style={S.name}>{title.trim()}</Text>
          <Text style={S.text}>{content.trim()}</Text>
          {!!draft.tags.length && <Text style={S.meta}>{draft.tags.join(" · ")}</Text>}
          {dimensions.map(([key, name]) => scores[key] !== undefined && <Text style={S.meta} key={key}>{name} {scores[key]} / 10</Text>)}
        </View>
        <View style={[S.row, { justifyContent: "flex-start" }]}>
          <ShieldCheck size={19} color={colors.primaryForeground} />
          <Text style={S.name}>匿名安全检查</Text>
        </View>
        <Text style={S.meta}>提交前请逐项确认。独特的经历和细节也可能让人认出你。</Text>
        {checks.map((item, i) => <Pressable key={item} disabled={busy} accessibilityRole="checkbox" accessibilityLabel={item}
          accessibilityState={{ checked: !!checked[i] }} aria-checked={!!checked[i]} style={styles.check} testID={`submit-safety-${i}`}
          onPress={() => setChecked(current => checks.map((_, j) => i === j ? !current[j] : !!current[j]))}>
          <View style={[styles.box, checked[i] && { backgroundColor: colors.primary, borderColor: colors.primary }]}>
            {checked[i] && <Check color={colors.onPrimary} size={16} />}
          </View>
          <Text style={[S.text, { flex: 1 }]}>{item}</Text>
        </Pressable>)}
      </>}
      {!!error && <Text style={S.error} accessibilityRole="alert">{error}</Text>}
      <View style={[S.row, styles.wrap]}>
        {step > 0 && <Action label="上一步" disabled={busy} onPress={() => go(step - 1)} testID="submit-prev" />}
        <Action wide active label={step === 3 ? busy ? "提交中…" : "提交评价" : "下一步"}
          disabled={!canContinue || busy || changing} onPress={() => step === 3 ? void send() : go(step + 1)} testID="submit-next" />
      </View>
    </ScrollView>
  </>
}

function Numbers({ label, value, prefix, onChange }: {
  label: string; value?: number; prefix: string; onChange: (n: number) => void
}) {
  const S = useDirectoryStyles()
  const styles = useStyles()
  const { width } = useWindowDimensions()
  // 4+4+3 on narrow phones, 6+5 on regular phones, one row on tablets.
  const basis = width >= 628 ? "6%" : width >= 368 ? "14%" : "22%"
  return <View style={styles.choices}>
    {Array.from({ length: 11 }, (_, i) => <Pressable key={i} accessibilityRole="button" accessibilityLabel={`${label} ${i} 分`}
      accessibilityState={{ selected: value === i }} aria-pressed={value === i} style={[styles.number, { flexBasis: basis }, value === i && S.active]}
      testID={`${prefix}-${i}`} onPress={() => onChange(i)}>
      <Text style={[S.action, value === i && S.selectedText]}>{i}</Text>
    </Pressable>)}
  </View>
}

function Dimensions({ scores, onChange }: { scores: Scores; onChange: (scores: Scores) => void }) {
  const [expanded, setExpanded] = useState<string>()
  const S = useDirectoryStyles()
  const styles = useStyles()
  const colors = useColors()
  return <View style={S.card}>
    {dimensions.map(([key, label]) => {
      const open = expanded === key
      return <View key={key}>
        <Pressable accessibilityRole="button" accessibilityLabel={label} aria-expanded={open}
          accessibilityState={{ expanded: open }} onPress={() => setExpanded(open ? undefined : key)} style={[S.row, styles.option]}>
          <Text style={[S.text, { flex: 1 }]}>{label}</Text>
          <Text style={S.meta}>{scores[key] === undefined ? "未评" : scores[key] + " 分"}</Text>
          <ChevronDown color={colors.muted} size={16} style={{ transform: [{ rotate: open ? "180deg" : "0deg" }] }} />
        </Pressable>
        {open && <Numbers label={label} value={scores[key]} prefix={`submit-dim-${key}`}
          onChange={value => { onChange({ ...scores, [key]: value }); setExpanded(undefined) }} />}
        {open && scores[key] !== undefined && <Action label="清除此项" onPress={() => { onChange({ ...scores, [key]: undefined }); setExpanded(undefined) }} />}
      </View>
    })}
  </View>
}

const useStyles = themed(colors => StyleSheet.create({
  progress: { height: 4, borderRadius: 2, flex: 1, backgroundColor: colors.surfaceHover },
  choices: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  wrap: { flexWrap: "wrap" },
  option: { minHeight: 44, justifyContent: "center", paddingVertical: 5 },
  textarea: { minHeight: 148, textAlignVertical: "top" },
  number: { minWidth: 44, flexGrow: 1, height: 44, justifyContent: "center", alignItems: "center", borderRadius: 14, backgroundColor: colors.surfaceHover },
  check: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 44 },
  box: { width: 22, height: 22, borderWidth: 1, borderRadius: 7, borderColor: colors.muted, alignItems: "center", justifyContent: "center" },
}))
