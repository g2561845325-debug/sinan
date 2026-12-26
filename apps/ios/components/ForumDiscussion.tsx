import { useCallback, useEffect, useRef, useState } from "react"
import { ActivityIndicator, Pressable, Text, View } from "react-native"
import { router } from "expo-router"
import { ChevronDown, MessageCircle, ThumbsUp } from "lucide-react-native"
import { useColors } from "./Appearance"
import { Action, useDirectoryStyles } from "./DirectoryUI"
import { ForumComposer, type ForumDrafts } from "./ForumComposer"
import { draftKey, type ForumInterruption } from "../lib/forumRecovery"
import { categories, forumThread, votePost, type ForumPost, type ForumReply } from "../lib/api"

function statusLabel(status: string) {
  if (status === "pending_review") return "审核中"
  if (status === "rejected") return "未通过审核"
  return "已隐藏"
}

export type Discussion = Awaited<ReturnType<typeof forumThread>>

function combineReplies(data: Discussion, previous: ForumReply[] = [], focus?: string) {
  const items = [...previous, ...data.myReplies, ...data.replies]
  if (focus && data.focusedReply?.id === focus) items.unshift(data.focusedReply)
  return Array.from(new Map(items.map(reply => [reply.id, reply])).values())
}

function ReplyPanel({ reply, focused }: { reply: ForumReply; focused?: boolean }) {
  const S = useDirectoryStyles()
  const colors = useColors()
  return <View style={[S.panel, focused && { borderLeftWidth: 3, borderLeftColor: colors.primary }]}>
    {focused && <Text accessibilityRole="header" style={S.emphasis}>消息中的回复</Text>}
    <Text style={S.meta}>{reply.isMine ? "我" : reply.authorLabel}{reply.isPostAuthor ? " · 楼主" : ""}
      {reply.status !== "visible" ? " · " + statusLabel(reply.status) : ""}</Text>
    {reply.parent && <Text style={S.meta} numberOfLines={2}>回复「{reply.parent.excerpt}」</Text>}
    <Text style={S.text}>{reply.content}</Text>
  </View>
}

export function ForumDiscussion({ owner, item, login, interrupted, recovered, update, inCompany, drafts, initial, replyId, expanded, onToggle, beforeOpen, measure }: {
  owner?: string; item: ForumPost; login?: (replyTo?: string) => void
  interrupted: ForumInterruption; recovered: boolean
  update: (result: Pick<ForumPost, "usefulCount" | "isUseful">) => void
  inCompany: boolean; drafts: ForumDrafts; initial?: Discussion; replyId?: string
  expanded?: boolean; onToggle: (open: boolean) => void
  beforeOpen: () => void; measure: (y: number) => void
}) {
  const S = useDirectoryStyles()
  const colors = useColors()
  const [open, setOpen] = useState(() => expanded ?? (!!initial || drafts.has(draftKey({ post: item.id, company: item.companyId }))))
  const request = useRef(0)
  const pending = useRef(false)
  const voteLock = useRef(false)
  const [replies, setReplies] = useState<ForumReply[] | undefined>(() => initial && combineReplies(initial, [], replyId))
  const [fullPost, setFullPost] = useState(false)
  const [cursor, setCursor] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [note, setNote] = useState("")
  const [failed, setFailed] = useState(false)
  const [voting, setVoting] = useState(false)
  const [voteError, setVoteError] = useState("")
  const visible = item.status === "visible"
  const focused = replyId && replies?.find(reply => reply.id === replyId && (visible || reply.isMine))
  const canFold = (!!replyId || recovered) && (item.title.length > 42 || item.content.length > 60 ||
    item.title.split("\n").length > 3 || item.content.split("\n").length > 3)

  useEffect(() => {
    if (!initial) return
    request.current++
    pending.current = false
    setReplies(combineReplies(initial, [], replyId))
    setCursor(initial.nextCursor)
    setFailed(false)
    setLoading(false)
  }, [initial, replyId])

  const load = useCallback(async (after?: string, refresh = false) => {
    if (pending.current && !refresh) return
    const current = ++request.current
    pending.current = true
    setLoading(true)
    setFailed(false)
    try {
      const data = await forumThread(item.id, after, after ? undefined : replyId)
      if (request.current !== current) return
      if (data.post?.id !== item.id || !Array.isArray(data.replies) || !Array.isArray(data.myReplies)) {
        throw new Error("回复加载失败")
      }
      setReplies(list => combineReplies(data, after ? list : [], replyId))
      setCursor(data.nextCursor)
    } catch {
      if (request.current === current) setFailed(true)
    } finally {
      if (request.current === current) {
        pending.current = false
        setLoading(false)
      }
    }
  }, [item.id, replyId])

  useEffect(() => {
    if (open && !initial && visible && !replies && !failed) void load()
  }, [open, initial, visible, replies, failed, load])

  async function vote() {
    if (voteLock.current) return
    if (login) return login()
    voteLock.current = true
    setVoting(true)
    setVoteError("")
    try {
      const { isUseful, usefulCount } = await votePost(item.id, !item.isUseful)
      if (isUseful !== !item.isUseful || !Number.isInteger(usefulCount) || usefulCount < 0) {
        throw new Error("赞同未保存，请重试")
      }
      update({ isUseful, usefulCount })
    } catch (cause) { setVoteError(cause instanceof Error ? cause.message : "赞同未保存，请重试") }
    finally { voteLock.current = false; setVoting(false) }
  }

  function toggle() {
    onToggle(!open)
    setOpen(!open)
  }

  const composer = login ? <Action label="登录后回复" onPress={() => login(item.id)} />
    : owner && <ForumComposer owner={owner} interrupted={interrupted} drafts={drafts} post={item.id} company={item.companyId} published={() => {
      setNote("回复已提交，审核通过后公开。")
      void load(undefined, true)
    }} />

  return <View onLayout={event => measure(event.nativeEvent.layout.y)}
    style={{ gap: 9, paddingTop: 16, paddingBottom: 6, borderTopColor: colors.borderSoft, borderTopWidth: 1 }}>
    <View style={S.row}>
      <Pressable style={{ flexShrink: 1 }} accessibilityRole="link" hitSlop={8} onPress={() => {
        beforeOpen()
        if (inCompany) router.push(`/company/${item.companyId}`)
        else router.push({ pathname: "/community", params: { companyId: item.companyId, name: item.companyName } })
      }}>
        <Text numberOfLines={1} style={S.emphasis}>{inCompany ? "公司档案" : item.companyName} ›</Text>
      </Pressable>
      <Text style={S.meta}>{categories[item.category]} · {new Date(item.createdAt).toLocaleDateString("zh-CN")}</Text>
    </View>
    <Pressable accessibilityRole="button" aria-expanded={canFold ? fullPost : open} accessibilityState={{ expanded: canFold ? fullPost : open }} style={{ gap: 7 }}
      onPress={canFold ? () => setFullPost(full => !full) : toggle}>
      <Text style={[S.name, { fontSize: 18, lineHeight: 26 }]} numberOfLines={canFold && !fullPost ? 3 : undefined}>{item.title}</Text>
      <Text style={S.text} numberOfLines={canFold ? fullPost ? undefined : 3 : open ? undefined : 4}>{item.content}</Text>
      {canFold && <Text style={S.emphasis}>{fullPost ? "收起全文" : "展开全文"}</Text>}
    </Pressable>
    <View style={S.row}>
      <Text numberOfLines={1} style={[S.meta, { flex: 1 }]}>{item.isMine ? "我" : item.authorLabel}</Text>
      {visible ? <>
        <Pressable accessibilityRole="button" accessibilityLabel={(item.isUseful ? "取消赞同" : "赞同") + "，" + item.usefulCount + " 人"}
          aria-pressed={item.isUseful} accessibilityState={{ selected: item.isUseful }} disabled={voting} onPress={vote}
          style={[S.row, { minHeight: 44, minWidth: 52, justifyContent: "center", gap: 5 }]}>
          <ThumbsUp size={17} fill={item.isUseful ? colors.ink : "none"} color={item.isUseful ? colors.ink : colors.muted} />
          <Text style={item.isUseful ? S.emphasis : S.meta}>{item.usefulCount}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" aria-expanded={open} accessibilityState={{ expanded: open }} onPress={toggle}
          style={[S.row, { minHeight: 44, gap: 5 }]}>
          {open ? <ChevronDown size={17} color={colors.muted} /> : <MessageCircle size={17} color={colors.muted} />}
          <Text style={S.meta}>{open ? "收起讨论" : item.replyCount + " 条回复"}</Text>
        </Pressable>
      </> : <Text style={S.emphasis}>{statusLabel(item.status)}</Text>}
    </View>
    {!!voteError && <Text accessibilityRole="alert" style={S.error}>{voteError}</Text>}
    {replyId && open && replies && (focused
      ? <ReplyPanel focused reply={focused} />
      : <Text accessibilityLiveRegion="polite" style={S.text}>消息中的回复已删除或暂不可见。</Text>)}
    {visible && (open || replies || failed || loading) && <View style={{ display: open ? "flex" : "none", gap: 12, paddingBottom: 15 }}>
      {recovered && composer}
      {replies?.map(reply => reply.id !== replyId && <ReplyPanel key={reply.id} reply={reply} />)}
      {loading ? <ActivityIndicator /> : (failed || cursor) && <Action label={failed ? "重新加载回复" : "更多回复"}
        onPress={() => void load(cursor ?? undefined)} />}
      {!!note && <Text accessibilityLiveRegion="polite" style={S.emphasis}>{note}</Text>}
      {!recovered && composer}
    </View>}
  </View>
}
