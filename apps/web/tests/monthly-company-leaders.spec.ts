import { expect, test } from "@playwright/test"

import { currentChinaMonth } from "../src/lib/server/monthly-company-leaders"

test("monthly leaderboard uses China calendar boundaries", () => {
  const september = currentChinaMonth(new Date("2026-09-30T15:59:59Z"))
  expect(september.label).toBe("2026年9月")
  expect(september.start.toISOString()).toBe("2026-08-31T16:00:00.000Z")
  expect(september.end.toISOString()).toBe("2026-09-30T16:00:00.000Z")

  const october = currentChinaMonth(new Date("2026-09-30T16:00:00Z"))
  expect(october.label).toBe("2026年10月")
  expect(october.start.toISOString()).toBe("2026-09-30T16:00:00.000Z")
  expect(october.end.toISOString()).toBe("2026-10-31T16:00:00.000Z")
})
