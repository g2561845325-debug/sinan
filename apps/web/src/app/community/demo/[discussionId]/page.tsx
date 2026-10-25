import { notFound } from "next/navigation"

import { DemoDiscussionDetail } from "@/components/community/demo-discussion-detail"
import { getCommunityInsights } from "@/lib/glassdoor-insights"
import { companies, getDiscussionReplies, reviewDiscussions } from "@/lib/mock-data"

export default async function DemoDiscussionPage({ params }: { params: Promise<{ discussionId: string }> }) {
  const { discussionId } = await params
  const item = getCommunityInsights(companies, reviewDiscussions).find((entry) => entry.discussionId === discussionId)
  if (!item) notFound()

  return <DemoDiscussionDetail item={item} initialReplies={getDiscussionReplies(discussionId)} />
}
