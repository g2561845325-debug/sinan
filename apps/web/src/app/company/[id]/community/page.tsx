import { guestTimeline } from "@/lib/server/community"
import { notFound } from "next/navigation"
import { CommunityTimeline } from "@/components/community/timeline"
import { getPublicCompanyDetail } from "@/lib/server/public-company-data"
import { topics } from "@/lib/community"

export default async function CompanyCommunity({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ topic?: string }>
}) {
  const { id } = await params
  const item = await getPublicCompanyDetail(id)
  if (!item) notFound()
  const query = await searchParams
  const topic = topics.find(t => t === query.topic)
  const initial = await guestTimeline({ companyId: id, topic })
  return <CommunityTimeline initial={initial} key={id + topic} initialTopic={topic}
    company={{ id, name: item.shortName || item.name, website: item.website, logoUrl: item.logoUrl }} />
}
