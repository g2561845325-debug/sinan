import { useLocalSearchParams } from "expo-router"
import { CommunityFeed } from "../components/CommunityFeed"

export default function CompanyCommunityScreen() {
  const { companyId, name, compose, feed, replyTo } = useLocalSearchParams<{
    companyId?: string; name?: string; compose?: string; feed?: string; replyTo?: string
  }>()
  if (typeof replyTo === "string" && replyTo) return <CommunityFeed key={"reply/" + replyTo} replyTo={replyTo} />
  const view = feed === "mine" || feed === "following" ? feed : undefined
  return <CommunityFeed key={[companyId, view, compose].join("/")} companyId={companyId}
    name={name} initialView={view} compose={compose === "1"} />
}
