import { useCallback, useRef, useState } from "react"
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, View } from "react-native"
import { router, useFocusEffect } from "expo-router"
import { SolidTopbar } from "./SinanPrimitives"
import { Action, useDirectoryStyles } from "./DirectoryUI"
import { useColors } from "./Appearance"
import { CompanyOrbit } from "./CompanyOrbit"
import { ForumComposer, type ForumDrafts } from "./ForumComposer"
import { ForumDiscussion, type Discussion } from "./ForumDiscussion"
import { ApiError, followedCompanies, followCompany, forumFeed, forumThread, getSession, type ForumPost, type ForumView } from "../lib/api"

const labels = { latest: "最新", useful: "最多赞同", following: "关注", mine: "我的帖子" }
const views: ForumView[] = ["latest", "useful", "following"]

function FollowButton({ id, login }: { id: string; login?: () => void }) {
  const [value, setValue] = useState<boolean>()
  const [failed, setFailed] = useState(false)
  const [retry, setRetry] = useState(0)
  const [busy, setBusy] = useState(false)
  const writing = useRef(false)
  const guest = !!login
  useFocusEffect(useCallback(() => {
    if (guest || writing.current) return
    let live = true
    setValue(undefined)
    setFailed(false)
    followedCompanies().then(data => { if (live) setValue(data.companyIds.includes(id)) })
      .catch(() => { if (live) setFailed(true) })
    return () => { live = false }
  }, [guest, id, retry]))
  async function toggle() {
    if (login) return login()
    if (writing.current) return
    if (value === undefined) { setRetry(n => n + 1); return }
    writing.current = true
    setBusy(true)
    setFailed(false)
    try {
      const result = await followCompany(id, !value)
      if (result.following !== !value) throw new Error("关注状态未确认")
      setValue(result.following)
    } catch { setFailed(true) }
    finally { writing.current = false; setBusy(false) }
  }
  // A failed PUT can be retried with the same desired state. Only repeat the
  // initial GET when there is no confirmed state to act on.
  const label = !failed ? value ? "已关注" : "关注"
    : value === undefined ? "重试关注状态" : value ? "重试取消关注" : "重试关注"
  return <Action label={label} accessibilityState={{ selected: !!value }}
    disabled={busy || (!guest && !failed && value === undefined)} onPress={toggle} />
}

type Props = { companyId?: string; name?: string; initialView?: "mine" | "following"; compose?: boolean; replyTo?: string; replyId?: string }

export function CommunityFeed({ companyId, name, initialView, compose, replyTo, replyId }: Props) {
  const S = useDirectoryStyles()
  const colors = useColors()
  const [view, setView] = useState<ForumView>(initialView ?? "latest")
  const [posts, setPosts] = useState<ForumPost[]>([])
  const [cursor, setCursor] = useState<string | null>(null)
  const [busy, setBusy] = useState(true)
  const [failed, setFailed] = useState<"missing" | "failed">()
  const [moreFailed, setMoreFailed] = useState(false)
  const [user, setUser] = useState<string>()
  const [writing, setWriting] = useState(!!compose)
  const [note, setNote] = useState("")
  const [refresh, setRefresh] = useState(0)
  const request = useRef(0)
  const paging = useRef(false)
  // Keep unpublished writing in this screen only. When identity changes, use a
  // fresh map so an old in-flight submission cannot erase the next user's work.
  const [drafts, setDrafts] = useState<ForumDrafts>(() => new Map())
  const owner = useRef<string | undefined>(undefined)
  const [checking, setChecking] = useState(true)
  const [discussion, setDiscussion] = useState<Discussion>()
  const personal = view === "following" || view === "mine"
  const filtered = !!initialView || !!replyTo

  useFocusEffect(useCallback(() => {
    const current = ++request.current
    paging.current = false
    setChecking(true)
    setBusy(true)
    setMoreFailed(false)
    setFailed(undefined)
    // Load public data in parallel with the session, gate private feeds on identity.
    const session = getSession().then(viewer => {
      if (current !== request.current) return null
      if (owner.current !== viewer?.id) {
        owner.current = viewer?.id
        setDrafts(new Map())
        setNote("")
        setWriting(!!compose)
        setPosts([])
      }
      setUser(viewer?.id)
      setChecking(false)
      return viewer
    })
    async function loadFeed() {
      // A reply after login can belong to a later page or an older sort.
      // Resolve the intended post directly rather than searching the first page.
      if (replyTo) {
        const detail = await forumThread(replyTo, undefined, replyId)
        if (detail.post?.id !== replyTo || !Array.isArray(detail.replies) || !Array.isArray(detail.myReplies)) {
          throw new Error("帖子加载失败")
        }
        return { posts: [detail.post], nextCursor: null, detail }
      }
      if (personal && !(await session)) return null
      const result = await forumFeed(companyId, undefined, view)
      if (!Array.isArray(result.posts)) throw new Error("社区加载失败")
      return { ...result, detail: undefined }
    }
    Promise.all([session, loadFeed()]).then(([, result]) => {
      if (current !== request.current) return
      setPosts(result?.posts ?? [])
      setDiscussion(result?.detail)
      setCursor(result?.nextCursor ?? null)
    }).catch(cause => {
      if (current !== request.current) return
      setFailed(cause instanceof ApiError && cause.status === 404 ? "missing" : "failed")
      setPosts([])
      setCursor(null)
    }).finally(() => { if (current === request.current) setBusy(false) })
    return () => {
      request.current++
      if (replyTo) {
        setChecking(true)
        setPosts([])
        setDiscussion(undefined)
      }
    }
  }, [companyId, compose, refresh, personal, replyTo, replyId, view]))

  async function more() {
    if (!cursor || busy || paging.current) return
    const current = request.current
    paging.current = true
    setBusy(true)
    setMoreFailed(false)
    try {
      const data = await forumFeed(companyId, cursor, view)
      if (current !== request.current) return
      if (!Array.isArray(data.posts) || data.nextCursor === cursor) throw new Error("分页加载失败")
      setPosts(list => Array.from(new Map([...list, ...data.posts].map(item => [item.id, item])).values()))
      setCursor(data.nextCursor)
    } catch { if (current === request.current) setMoreFailed(true) }
    finally {
      if (current === request.current) {
        paging.current = false
        setBusy(false)
      }
    }
  }

  function login(write = false, postId?: string) {
    const params = new URLSearchParams()
    if (postId || replyTo) {
      params.set("replyTo", postId || replyTo || "")
      if (replyId) params.set("replyId", replyId)
    }
    else if (companyId) { params.set("companyId", companyId); params.set("name", name || "") }
    if (write) params.set("compose", "1")
    if (personal && !postId) params.set("feed", view)
    const next = params.toString() ? "/community?" + params : "/"
    router.push({ pathname: "/login", params: { next } })
  }

  function composePost() {
    if (!companyId) return router.push({ pathname: "/search", params: { intent: "post" } })
    if (!user) return login(true)
    setNote("")
    setWriting(v => !v)
  }

  const signIn = user ? undefined : (postId?: string) => login(false, postId)
  const title = replyTo ? "帖子讨论" : view === "mine" ? labels.mine : filtered ? "关注的公司动态" : companyId ? name || "公司社区" : "在场"
  return <View style={S.screen}>
    <SolidTopbar title={title} back={!!companyId || filtered} right={replyTo ? undefined : companyId
      ? <Action label="给公司打分" onPress={() => router.push(`/company/${companyId}/ratings`)} />
      : <Action active label="＋ 发帖" accessibilityLabel="发帖" onPress={composePost} />} />
    <ScrollView contentContainerStyle={[S.body, { gap: 10 }]} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets
      refreshControl={<RefreshControl refreshing={busy && !posts.length} tintColor={colors.muted} onRefresh={() => setRefresh(n => n + 1)} />}>
      {companyId ? <>
        <View style={S.row}>
          <Text style={[S.name, { flexShrink: 1 }]}>公司社区</Text>
          <View style={S.row}>
            {!checking && <FollowButton key={user} id={companyId} login={signIn} />}
            <Action active disabled={checking} label={writing && user ? "收起" : !user && compose ? "登录后发帖" : "＋ 发帖"} onPress={composePost} />
          </View>
        </View>
        {!checking && user && <View style={{ display: writing ? "flex" : "none" }}>
          <ForumComposer key={user} company={companyId} drafts={drafts} published={() => {
            setWriting(false)
            setNote("讨论已提交，审核通过后公开。可在「我的帖子」中查看。")
          }} />
        </View>}
      </> : !filtered && !checking && <CompanyOrbit posts={posts} />}
      {!!note && <Text accessibilityLiveRegion="polite" style={S.emphasis}>{note}</Text>}
      {!filtered && <View accessibilityRole="tablist" style={[S.row, { justifyContent: "flex-start", gap: 20 }]}>
        {views.filter(key => !companyId || key !== "following").map(key => {
          const active = view === key
          return <Pressable key={key} accessibilityRole="tab" aria-selected={active} accessibilityState={{ selected: active }}
            style={{ minHeight: 44, minWidth: 44, justifyContent: "center", alignItems: "center", borderBottomWidth: 2, borderBottomColor: active ? colors.ink : "transparent" }}
            onPress={() => {
              if (active) return
              request.current++
              setBusy(true)
              setPosts([])
              setCursor(null)
              setView(key)
            }}>
            <Text style={{ fontSize: 16, color: active ? colors.ink : colors.muted, fontWeight: active ? "700" : "500" }}>{labels[key]}</Text>
          </Pressable>
        })}
      </View>}
      <View>
        {!checking && posts.map(item => <ForumDiscussion key={item.id + (user || "")} item={item} inCompany={!!companyId}
          drafts={drafts} initial={discussion} replyId={replyId} login={signIn} update={result => {
            if (owner.current !== user) return
            setPosts(list => list.map(post => post.id === item.id ? { ...post, ...result } : post))
          }} />)}
      </View>
      {busy ? <ActivityIndicator color={colors.muted} /> : failed ? <View style={{ gap: 12 }}>
        {replyTo && <Text accessibilityRole="alert" style={S.text}>{failed === "missing" ? "帖子已删除或暂不可见。" : "帖子暂时加载失败，请重试。"}</Text>}
        <Action label={replyTo ? "重试加载帖子" : "重新加载社区"} onPress={() => setRefresh(n => n+1)} />
      </View> :
        personal && !user ? <View style={S.panel}>
          <Text style={S.name}>{view === "following" ? "关注你感兴趣的公司" : "查看自己发布的帖子"}</Text>
          <Text style={S.text}>{view === "following" ? "登录后，在公司社区点「关注」，有新讨论时就能在这里看到。" : "登录后可以查看自己的发帖和审核状态。"}</Text>
          <Action active label="登录" onPress={() => login()} />
        </View> : !posts.length ? <View style={S.panel}>
          <Text style={S.text}>{view === "following" ? "关注的公司还没有新讨论，去看看其他公司吧。" : companyId ? "还没有公开讨论，来分享你的工作体验吧。" : "还没有帖子，去公司社区聊聊吧。"}</Text>
          {!companyId && <Action label="找公司讨论" onPress={() => router.navigate("/search")} />}
        </View> : cursor && <Action label={moreFailed ? "加载失败，重试" : "更多讨论"} onPress={more} />}
    </ScrollView>
  </View>
}
