import { expect, test } from "@playwright/test"

import { currentChinaMonth, currentChinaYear, getCompanyLeaderboard } from "../src/lib/server/company-leaders"

test("company leaderboard uses China calendar boundaries", () => {
  const september = currentChinaMonth(new Date("2026-09-30T15:59:59Z"))
  expect(september.label).toBe("2026年9月")
  expect(september.start.toISOString()).toBe("2026-08-31T16:00:00.000Z")
  expect(september.end.toISOString()).toBe("2026-09-30T16:00:00.000Z")

  const october = currentChinaMonth(new Date("2026-09-30T16:00:00Z"))
  expect(october.label).toBe("2026年10月")
  expect(october.start.toISOString()).toBe("2026-09-30T16:00:00.000Z")
  expect(october.end.toISOString()).toBe("2026-10-31T16:00:00.000Z")

  const previousYear = currentChinaYear(new Date("2025-12-31T15:59:59Z"))
  expect(previousYear.label).toBe("2025年度")
  expect(previousYear.start.toISOString()).toBe("2024-12-31T16:00:00.000Z")
  expect(previousYear.end.toISOString()).toBe("2025-12-31T16:00:00.000Z")

  const currentYear = currentChinaYear(new Date("2025-12-31T16:00:00Z"))
  expect(currentYear.label).toBe("2026年度")
  expect(currentYear.start.toISOString()).toBe("2025-12-31T16:00:00.000Z")
  expect(currentYear.end.toISOString()).toBe("2026-12-31T16:00:00.000Z")
})

test("local preview shows real companies without inventing scores", async () => {
  const previousDatabaseUrl = process.env.DATABASE_URL
  delete process.env.DATABASE_URL
  try {
    const leaderboard = await getCompanyLeaderboard()
    expect(leaderboard.year.leaders).toEqual([])
    expect(leaderboard.month.leaders).toEqual([])
    expect(leaderboard.featured).toHaveLength(8)
    expect(leaderboard.featured[0]).toMatchObject({ name: "字节跳动", score: null, reviewCount: 0 })
  } finally {
    if (previousDatabaseUrl === undefined) delete process.env.DATABASE_URL
    else process.env.DATABASE_URL = previousDatabaseUrl
  }
})
