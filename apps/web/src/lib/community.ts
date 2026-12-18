import { hasSensitive, hasAttackWord } from "./content-guard"

export const topics = ["工作日常", "职场求助", "薪酬福利", "面试求职", "职业成长", "团队管理"] as const
export type Topic = typeof topics[number]
export type CommunityItem = {
  id: string; companyId: string | null; company: string | null; label: string; prompt: boolean
  content: string; topic: string; createdAt: string; mine: boolean; pending: boolean
  likes: number; replies: number; liked: boolean; saved: boolean; verified: boolean
}
export type Timeline = { items: CommunityItem[]; more: boolean; live: boolean }
export function postError(content: string) {
  const text = content.trim()
  if (!text) return "请输入内容"
  if (text.length > 1200) return "请控制在 1200 字以内"
  if (hasSensitive(text)) return "请删除联系方式或个人身份信息后再发布"
  if (hasAttackWord(text)) return "请用具体经历描述问题，避免攻击性表达"
  return ""
}
