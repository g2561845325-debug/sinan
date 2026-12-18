import { validateDiscussionContent } from "@/lib/content-guard"

export type CompanyComment = {
  id: string
  parentId: string | null
  content: string
  createdAt: string
  label: string
  verified: boolean
  mine: boolean
  pending: boolean
  replyCount: number
}

export type CommentPage = { items: CompanyComment[]; total: number }
export type CommentOrder = "latest" | "replies"
export const commentPageSize = 12

export function commentError(content: string) {
  const text = content.trim()
  const validation = validateDiscussionContent(text)
  return validation.ok ? null : validation.message ?? "请调整内容后再发布。"
}

export function previewPage(comments: CompanyComment[], parentId: string | null, order: CommentOrder, offset: number): CommentPage {
  const counts = new Map<string, number>()
  for (const comment of comments) {
    if (comment.parentId) counts.set(comment.parentId, (counts.get(comment.parentId) ?? 0) + 1)
  }
  const items = comments.filter(comment => comment.parentId === parentId)
    .map(comment => ({ ...comment, replyCount: counts.get(comment.id) ?? 0 }))
    .sort((a, b) => (!parentId && order === "replies" && b.replyCount - a.replyCount)
      || b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id))
  return { items: items.slice(offset, offset + commentPageSize), total: items.length }
}
