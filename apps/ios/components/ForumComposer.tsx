import { useRef, useState } from "react"
import { Text, View } from "react-native"
import { uuid } from "expo-modules-core"
import { Action, useDirectoryStyles } from "./DirectoryUI"
import { SolidInput } from "./SolidInput"
import { categories, forumWrite, SessionChangedError, SessionVerificationError } from "../lib/api"
import { draftKey, type ForumDraft, type ForumDrafts, type ForumInterruption } from "../lib/forumRecovery"

export type { ForumDrafts } from "../lib/forumRecovery"
const empty: ForumDraft = { title: "", category: "experience", content: "" }

export function ForumComposer({ owner, post, company, drafts, interrupted, published }: {
  owner: string; interrupted: ForumInterruption
  post?: string; company: string; drafts: ForumDrafts; published: () => void
}) {
  const S = useDirectoryStyles()
  const key = draftKey({ company, post })
  const [draft, setDraft] = useState(() => drafts.get(key) ?? empty)
  const { title, category, content } = draft
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const lock = useRef(false)
  const limit = post ? 1000 : 3000
  const hint = !post && title.trim().length < 4 ? "标题至少 4 个字"
    : content.trim().length < (post ? 2 : 10) ? post ? "回复至少 2 个字" : "正文至少 10 个字" : ""

  function edit(patch: Partial<ForumDraft>) {
    const next = { ...draft, ...patch, requestId: undefined }
    if (next.title || next.content || (!post && next.category !== empty.category)) drafts.set(key, next)
    else drafts.delete(key)
    setDraft(next)
    setError("")
  }

  async function submit() {
    if (lock.current || hint) return
    lock.current = true
    setBusy(true)
    setError("")
    let requestId = draft.requestId
    try {
      requestId ||= uuid.v4()
      const sending = { ...draft, requestId }
      drafts.set(key, sending)
      setDraft(sending)
      const response = post
        ? await forumWrite(`posts/${post}/replies`, { content, requestId }, owner)
        : await forumWrite("posts", { companyId: company, category, title, content, requestId }, owner)
      const result = (response as Record<string, { id?: string; status?: string }> | null)?.[post ? "reply" : "post"]
      if (!result?.id || !result.status || !["pending_review", "visible", "hidden", "rejected"].includes(result.status)) {
        throw new Error("未能确认提交结果，请重试")
      }
      // A different tab can have reopened this editor and changed its draft.
      if (drafts.get(key)?.requestId === requestId) drafts.delete(key)
      setDraft(empty)
      published()
    } catch (cause) {
      if (cause instanceof SessionChangedError || cause instanceof SessionVerificationError) {
        if (requestId && drafts.get(key)?.requestId === requestId) {
          interrupted(cause instanceof SessionChangedError ? cause.reason : "verify", { company, post })
        }
        return
      }
      setError(cause instanceof Error ? cause.message : "未提交，请重试")
    }
    finally { lock.current = false; setBusy(false) }
  }
  return <View style={{ gap: 10 }}>
    {!post && <>
      <View style={[S.row, { flexWrap: "wrap", justifyContent: "flex-start" }]}>
        {(Object.keys(categories) as (keyof typeof categories)[]).map(key => <Action key={key}
          active={category === key} accessibilityState={{ selected: category === key }} disabled={busy}
          label={categories[key]} onPress={() => { if (key !== category) edit({ category: key }) }} />)}
      </View>
      <SolidInput editable={!busy} accessibilityLabel="帖子标题" placeholder="标题" maxLength={100}
        value={title} onChangeText={title => edit({ title })} />
    </>}
    <SolidInput multiline editable={!busy} maxLength={limit} style={{ minHeight: post ? 86 : 130, textAlignVertical: "top" }}
      accessibilityLabel={post ? "回复内容" : "帖子正文"} placeholder={post ? "写下回复…" : "聊聊你的经历或想问的事…"}
      value={content} onChangeText={content => edit({ content })} />
    <View style={S.row}><Text style={S.meta}>{hint}</Text><Text style={S.meta}>{content.length} / {limit}</Text></View>
    <Text style={S.meta}>请勿透露真实姓名或联系方式。内容通过审核后公开。</Text>
    {!!error && <Text accessibilityRole="alert" style={S.error}>{error}</Text>}
    <Action active label={busy ? "提交中…" : post ? "提交回复" : "发布讨论"} disabled={busy || !!hint} onPress={submit} />
  </View>
}
