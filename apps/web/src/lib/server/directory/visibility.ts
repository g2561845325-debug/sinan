import { and, eq, sql, type SQL } from "drizzle-orm"
import { companies } from "@/db/schema/companies"
import { directoryIds } from "./index"

// Imported profiles must still be in the current snapshot. For individually approved
// companies accept exact counts and unambiguous lower bounds, never "100人以下".
const ids = "{" + directoryIds.join(",") + "}"
const snapshot = new Set(directoryIds)
const size = sql`regexp_replace(${companies.size}, '[,[:space:]]', '', 'g')`
const lowerBound = sql`substring(${size} from '^([0-9]+)(?:[-~至–][0-9]+)?[+]?人?(?:以上)?$')::numeric`

function visible(inSnapshot: SQL) {
  return sql`(
    CASE
      WHEN ${lowerBound} < 100 THEN false
      WHEN ${inSnapshot} THEN true
      ELSE ${companies.source} IN ('platform_verified', 'user_added') AND ${lowerBound} >= 100
    END
  )`
}

export const listedCompany = visible(sql`${companies.id} = ANY(${ids}::uuid[])`)

// A point lookup only needs one boolean instead of sending the full UUID array.
// Keep the ID constraint here so the boolean can never authorize another company.
export function listedCompanyById(id: string) {
  return and(eq(companies.id, id), visible(sql`${snapshot.has(id.toLowerCase())}::boolean`))
}
