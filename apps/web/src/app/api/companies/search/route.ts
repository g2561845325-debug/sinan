import { NextRequest, NextResponse } from "next/server"
import { and, eq, inArray, isNull, sql } from "drizzle-orm"
import { companies } from "@/db/schema/companies"
import { reviews } from "@/db/schema/reviews"
import { toPublicCompanyView } from "@/lib/server/company-view"
import { inferPublicCBTI } from "@/lib/server/company-cbti"
import { listedCompany } from "@/lib/server/directory/visibility"
import { previewDirectory, selectDirectory } from "@/lib/server/directory"

const publicCacheHeaders = {
  "Cache-Control": "public, max-age=60, stale-while-revalidate=300",
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const q = (searchParams.get("q") ?? "").trim()
  const city = searchParams.get("city") ?? undefined
  const industry = searchParams.get("industry") ?? undefined

  const directory = searchParams.get("view") === "directory"
  if (q.length > 160) return NextResponse.json({ error: "搜索内容过长" }, { status: 400 })

  try {
    if (!process.env.DATABASE_URL) {
      if (process.env.NEXT_PUBLIC_APP_ENV === "production") {
        return NextResponse.json(
          { error: "Service unavailable" },
          { status: 503 },
        )
      }

      const results = selectDirectory(previewDirectory(), searchParams)
      return NextResponse.json(directory ? results : { companies: results.companies }, { headers: publicCacheHeaders })
    }

    const { db } = await import("@/db/client")

    const conditions: ReturnType<typeof and>[] = [
      listedCompany,
      eq(companies.reviewStatus, "reviewable"),
      isNull(companies.deletedAt),
    ]

    if (city) conditions.push(eq(companies.city, city))
    if (industry) conditions.push(eq(companies.industry, industry))

    // Compare normalized identities before pagination. Terms are bound as SQL
    // parameters and matched literally, including '%' and '_' in user input.
    const normalize = (s: string) => s.normalize("NFKC").toLowerCase().replace(/[\s·•,.，。()_-]+/g, "")
    const needle = normalize(q)
    const normalized = (expr: ReturnType<typeof sql>) =>
      sql`lower(regexp_replace(normalize(coalesce(${expr}, ''), NFKC), '[[:space:]·•,.，。()_-]+', '', 'g'))`
    const name = normalized(sql`${companies.name}`)
    const names = normalized(sql`concat_ws('|', ${companies.name}, ${companies.shortName},
      ${companies.registeredName}, ${companies.englishName}, array_to_string(${companies.aliases}, '|'))`)
    const combined = normalized(sql`concat_ws('|', ${names}, ${companies.city}, ${companies.industry},
      CASE WHEN ${companies.source}='import' THEN ${companies.description} END)`)
    if (q) {
      const words = [...new Set(q.split(/\s+/).map(normalize).filter(Boolean))].slice(0, 8)
      conditions.push(needle ? sql`(strpos(${combined}, ${needle}) > 0 OR
        (${sql.join(words.map(w => sql`strpos(${combined}, ${w}) > 0`), sql` AND `)}))` : sql`false`)
    }
    const relevance = q ? [sql`CASE
      WHEN ${name} = ${needle} THEN 0
      WHEN ${needle} = ANY(string_to_array(${names}, '|')) THEN 1
      WHEN strpos('|' || ${names}, '|' || ${needle}) > 0 THEN 2
      WHEN strpos(${names}, ${needle}) > 0 THEN 3 ELSE 4 END`] : []
    const stable = [sql`${companies.createdAt} DESC`, companies.id]
    if (directory) {
      const stats = db.select({
        companyId: reviews.companyId,
        count: sql<number>`count(*)::int`.as("visible_review_count"),
        score: sql<number>`round(avg(${reviews.directionScore})::numeric, 1)`.as("avg_direction"),
      }).from(reviews).where(and(
        inArray(reviews.status, ["visible", "limited_visible"]), isNull(reviews.deletedAt),
      )).groupBy(reviews.companyId).as("company_stats")
      if (searchParams.get("rated") === "1") conditions.push(sql`${stats.count} > 0`)
      const sort = searchParams.get("sort")
      const order = sort === "reviews" ? [sql`${stats.count} DESC NULLS LAST`]
        : sort === "score" ? [sql`${stats.score} DESC NULLS LAST`]
        : sort === "recent" ? [] : [sql`CASE WHEN ${companies.source} = 'platform_seed' THEN 0 ELSE 1 END`]
      const page = Math.min(100000, Math.max(1, Math.floor(Number(searchParams.get("page")) || 1)))
      const limit = 20
      const [matches, regions] = await Promise.all([
        db.select({
          company: companies, count: stats.count, score: stats.score,
          total: sql<number>`count(*) over()::int`, rated: sql<number>`count(${stats.count}) over()::int`,
        }).from(companies).leftJoin(stats, eq(stats.companyId, companies.id))
          .where(and(...conditions)).orderBy(...relevance, ...order, ...stable)
          .limit(limit).offset((page - 1) * limit),
        db.selectDistinct({ city: companies.city }).from(companies)
          .where(and(listedCompany, eq(companies.reviewStatus, "reviewable"), isNull(companies.deletedAt))),
      ])
      const total = Number(matches[0]?.total ?? 0)
      return NextResponse.json({
        companies: matches.map(({ company, count, score }) => ({
          ...toPublicCompanyView(company), reviewCount: Number(count ?? 0), directionScore: Number(score ?? 0),
        })),
        cities: regions.map(row => row.city).sort(new Intl.Collator("zh-CN").compare),
        page, pages: Math.ceil(total / limit), total, rated: Number(matches[0]?.rated ?? 0),
      }, { headers: publicCacheHeaders })
    }
    const rows = await db.select().from(companies)
      .where(and(...conditions)).orderBy(...relevance, ...stable).limit(50)


    if (!rows.length) return NextResponse.json({ companies: [] }, { headers: publicCacheHeaders })

    const companyIds = rows.map((row) => row.id)
    const [aggregates, signalRows] = await Promise.all([
      db
        .select({
          companyId: reviews.companyId,
          avgDirection: sql<number>`round(avg(${reviews.directionScore})::numeric, 1)`,
          recommendCount: sql<number>`count(*) filter (where ${reviews.recommendToJoin} = true)`,
          totalCount: sql<number>`count(*)`,
        })
        .from(reviews)
        .where(
          and(
            inArray(reviews.companyId, companyIds),
            inArray(reviews.status, ["visible", "limited_visible"]),
            isNull(reviews.deletedAt),
          ),
        )
        .groupBy(reviews.companyId),
      db
        .select({ companyId: reviews.companyId, directionScore: reviews.directionScore, questionnaire: reviews.questionnaire })
        .from(reviews)
        .where(
          and(
            inArray(reviews.companyId, companyIds),
            inArray(reviews.status, ["visible", "limited_visible"]),
            isNull(reviews.deletedAt),
          ),
        ),
    ])
    const aggregateByCompany = new Map(aggregates.map((item) => [item.companyId, item]))
    const signalsByCompany = new Map<string, typeof signalRows>()
    for (const signal of signalRows) {
      const companySignals = signalsByCompany.get(signal.companyId)
      if (companySignals) companySignals.push(signal)
      else signalsByCompany.set(signal.companyId, [signal])
    }

    return NextResponse.json(
      {
        companies: rows.map((row) => {
          const aggregate = aggregateByCompany.get(row.id)
          const reviewCount = Number(aggregate?.totalCount ?? 0)
          return {
            ...toPublicCompanyView(row),
            directionScore: reviewCount ? Number(aggregate?.avgDirection ?? 0) : 0,
            recommendationRate: reviewCount
              ? Math.round((Number(aggregate?.recommendCount ?? 0) / reviewCount) * 100)
              : 0,
            reviewCount,
            cbti: inferPublicCBTI(signalsByCompany.get(row.id) ?? []),
          }
        }),
      },
      { headers: publicCacheHeaders },
    )
  } catch (error) {
    console.error("GET /api/companies/search failed:", error)
    return NextResponse.json(
      { error: "Database not configured" },
      { status: 503 }
    )
  }
}
