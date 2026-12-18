import { ratingStats } from "@/lib/server/ratings"
import { discoveryCompanies, visibleReviewStats } from "@/lib/server/directory/discovery"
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
    if (searchParams.get("view") === "home") {
      const rows = await discoveryCompanies(searchParams.get("sort") === "recent")
      return NextResponse.json({ companies: rows }, { headers: publicCacheHeaders })
    }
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
    const identifiers = sql`concat_ws('|', ${companies.name}, ${companies.shortName},
      ${companies.registeredName}, ${companies.englishName}, array_to_string(${companies.aliases}, '|'))`
    const names = normalized(identifiers)
    const combined = normalized(sql`concat_ws('|', ${identifiers}, ${companies.city}, ${companies.industry},
      CASE WHEN ${companies.source}='import' THEN ${companies.description} END)`)
    if (q) {
      const words = [...new Set(q.split(/\s+/).map(normalize).filter(Boolean))].slice(0, 8)
      // A single term only needs one normalization and substring check per row.
      if (!needle) conditions.push(sql`false`)
      else if (words.length <= 1) conditions.push(sql`strpos(${combined}, ${needle}) > 0`)
      else conditions.push(sql`(strpos(${combined}, ${needle}) > 0 OR
        (${sql.join(words.map(w => sql`strpos(${combined}, ${w}) > 0`), sql` AND `)}))`)
    }
    const relevance = q ? [sql`CASE
      WHEN ${name} = ${needle} THEN 0
      WHEN ${needle} = ANY(string_to_array(${names}, '|')) THEN 1
      WHEN strpos('|' || ${names}, '|' || ${needle}) > 0 THEN 2
      WHEN strpos(${names}, ${needle}) > 0 THEN 3 ELSE 4 END`] : []
    const ratings = ratingStats(db)
    const stable = [sql`${companies.createdAt} DESC`, companies.id]
    if (directory) {
      const stats = visibleReviewStats(db)
      if (searchParams.get("rated") === "1") conditions.push(sql`${stats.count} > 0`)
      const sort = searchParams.get("sort")
      const order = sort === "reviews" ? [sql`${stats.count} DESC NULLS LAST`]
        : sort === "score" ? [sql`${ratings.stars} DESC NULLS LAST`]
        : sort === "recent" ? [] : [sql`CASE WHEN ${companies.source} = 'platform_seed' THEN 0 ELSE 1 END`]
      const page = Math.min(100000, Math.max(1, Math.floor(Number(searchParams.get("page")) || 1)))
      const limit = 20
      const [matches, regions] = await Promise.all([
        db.select({
          company: companies, count: stats.count, score: stats.score, employeeStars: ratings.stars, ratingCount: ratings.count,
          total: sql<number>`count(*) over()::int`, rated: sql<number>`count(${stats.count}) over()::int`,
        }).from(companies).leftJoin(stats, eq(stats.companyId, companies.id))
          .leftJoin(ratings, eq(ratings.companyId, companies.id))
          .where(and(...conditions)).orderBy(...relevance, ...order, ...stable)
          .limit(limit).offset((page - 1) * limit),
        db.selectDistinct({ city: companies.city }).from(companies)
          .where(and(listedCompany, eq(companies.reviewStatus, "reviewable"), isNull(companies.deletedAt))),
      ])
      const total = Number(matches[0]?.total ?? 0)
      return NextResponse.json({
        companies: matches.map(({ company, count, score, employeeStars, ratingCount }) => ({
          employeeStars, ratingCount: ratingCount ?? 0,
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
    const [aggregates, signalRows, ratingRows] = await Promise.all([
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
      db.select().from(ratings).where(inArray(ratings.companyId, companyIds)),
    ])
    const ratingByCompany = new Map(ratingRows.map(row => [row.companyId, row]))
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
          const score = ratingByCompany.get(row.id)
          const aggregate = aggregateByCompany.get(row.id)
          const reviewCount = Number(aggregate?.totalCount ?? 0)
          return {
            ...toPublicCompanyView(row), employeeStars: score?.stars ?? null, ratingCount: score?.count ?? 0,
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
