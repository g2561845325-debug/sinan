import { sql } from "drizzle-orm"
import { companies } from "@/db/schema/companies"
import { directoryIds } from "./index"

// One bound Postgres array keeps the condition identical for counts, results and rankings.
// Imported profiles must still be in the current snapshot. For individually approved
// companies accept exact counts and unambiguous lower bounds, never "100人以下".
const ids = "{" + directoryIds.join(",") + "}"
const size = sql`regexp_replace(${companies.size}, '[,[:space:]]', '', 'g')`
const lowerBound = sql`substring(${size} from '^([0-9]+)(?:[-~至–][0-9]+)?[+]?人?(?:以上)?$')::numeric`

export const listedCompany = sql`(
  CASE
    WHEN ${lowerBound} < 100 THEN false
    WHEN ${companies.id} = ANY(${ids}::uuid[]) THEN true
    ELSE ${companies.source} IN ('platform_verified', 'user_added') AND ${lowerBound} >= 100
  END
)`
