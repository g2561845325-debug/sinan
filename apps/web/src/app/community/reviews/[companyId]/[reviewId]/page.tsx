import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { notFound } from "next/navigation"

import { CommunityReviewPost } from "@/components/community/community-post"
import { ReviewDiscussionThread } from "@/components/review/review-discussion-thread"
import { ErrorState } from "@/components/common/error-state"
import { getPublicCompanyDetail, getPublicReviewDetail } from "@/lib/server/public-company-data"

export default async function CommunityReviewDetailPage({ params }: { params: Promise<{ companyId: string; reviewId: string }> }) {
  const { companyId, reviewId } = await params
  let company: Awaited<ReturnType<typeof getPublicCompanyDetail>>
  let review: Awaited<ReturnType<typeof getPublicReviewDetail>>
  try {
    ;[company, review] = await Promise.all([getPublicCompanyDetail(companyId), getPublicReviewDetail(companyId, reviewId)])
  } catch {
    return <ErrorState title="讨论暂时不可用" message="请稍后重试。" />
  }
  if (!company || !review) notFound()

  return <main className="min-h-screen bg-[#f5f7f6] px-3 py-5 sm:px-6 sm:py-8">
    <header className="mx-auto flex max-w-3xl items-center gap-2 pb-4">
      <Link href="/community" aria-label="返回社区" className="grid size-10 shrink-0 place-items-center rounded-full text-foreground transition-colors hover:bg-muted"><ArrowLeft className="size-5" /></Link>
      <div><p className="text-xs text-muted-foreground">社区讨论</p><h1 className="text-lg font-semibold">讨论详情</h1></div>
    </header>
    <div className="mx-auto max-w-3xl rounded-2xl border border-border bg-card [&>article]:rounded-t-2xl">
      <CommunityReviewPost review={review} company={{ id: company.id, name: company.name }} expanded />
      <ReviewDiscussionThread reviewId={review.id} companyId={company.id} />
    </div>
  </main>
}
