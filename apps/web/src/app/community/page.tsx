import { guestTimeline } from "@/lib/server/community"
import { redirect } from "next/navigation"
import { z } from "zod"
import { CommunityTimeline } from "@/components/community/timeline"
import { topics } from "@/lib/community"

export const metadata = { title: "职场社区 | 在场" }
export default async function CommunityPage({ searchParams }: { searchParams: Promise<{ companyId?: string; topic?: string; thread?: string }> }) {
  const params = await searchParams
  const company = z.uuid().safeParse(params.companyId)
  const topic = topics.find(t => t === params.topic)
  if (company.success) redirect("/company/" + company.data + "/community" + (topic ? "?topic=" + encodeURIComponent(topic) : ""))
  const thread = z.uuid().safeParse(params.thread)
  const initial = await guestTimeline({ topic, thread: thread.data })
  return <CommunityTimeline initial={initial} key={thread.data || topic || "community"} initialTopic={topic} thread={thread.data} />
}
