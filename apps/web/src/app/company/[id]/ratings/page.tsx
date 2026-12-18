import Link from "next/link"
import { notFound } from "next/navigation"
import { ChevronLeft } from "lucide-react"
import { CompanyLogo } from "@/components/company/company-logo"
import { RatingForm } from "@/components/company/rating-form"
import { getPublicCompanyDetail } from "@/lib/server/public-company-data"

export default async function RatingsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const company = await getPublicCompanyDetail(id)
  if (!company) notFound()
  return <section className="min-h-screen bg-muted/40 px-4 pt-4 pb-16">
    <div className="mx-auto max-w-5xl">
      <Link className="inline-flex min-h-11 items-center gap-1 text-sm text-muted-foreground hover:text-primary" href={"/company/" + id}><ChevronLeft className="size-4" />返回公司页</Link>
      <header className="my-5 flex flex-wrap items-center gap-4">
        <CompanyLogo name={company.name} website={company.website} logoUrl={company.logoUrl} large />
        <div><h1 className="text-2xl font-bold">{company.shortName || company.name}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{company.industry} · {company.city}</p></div>
        <Link href="/rate" className="ml-auto inline-flex min-h-11 items-center text-sm font-semibold text-primary-deep">更换公司</Link>
      </header>
      <RatingForm id={id} />
    </div>
  </section>
}
