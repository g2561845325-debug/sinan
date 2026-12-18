import brands from "./server/directory/brands.json"
import type { CompanyListItem } from "@/lib/types"

type CompanyFact = {
  id: string
  name: string
  city: string
  industry: string
  website: string
  sourceUrl?: string
  registeredName?: string
  description?: string
}

// Company identity and business facts only. Employee sentiment belongs exclusively to reviewed submissions.
export const curatedCompanyFacts: CompanyFact[] = brands

export function getCuratedCompany(id: string): CompanyListItem | null {
  const fact = curatedCompanyFacts.find((item) => item.id === id)
  if (!fact) return null
  return {
    id: fact.id,
    name: fact.name,
    registeredName: fact.registeredName ?? null,
    shortName: fact.name,
    englishName: null,
    aliases: null,
    city: fact.city,
    industry: fact.industry,
    size: null,
    financingStage: null,
    website: fact.website,
    logoUrl: null,
    description: fact.description ?? null,
    reviewStatus: "reviewable",
    claimedStatus: "unclaimed",
    verifiedIdentityCount: 0,
    source: "platform_seed",
    businessStatus: null,
    foundedDate: null,
    unifiedSocialCreditCode: null,
    registeredAddress: null,
    legalRepresentative: null,
    createdAt: "2026-10-24",
    updatedAt: "2026-10-24",
    directionScore: 0,
    recommendationRate: 0,
    reviewCount: 0,
    salaryRange: null,
    riskTags: [],
    highlights: [],
  }
}

export function getCompanyFactSource(id: string) {
  const fact = curatedCompanyFacts.find((item) => item.id === id)
  return fact?.sourceUrl ?? fact?.website ?? null
}
