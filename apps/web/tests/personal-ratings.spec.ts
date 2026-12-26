import { expect, test } from "@playwright/test"

test("guest account links preserve the return path and make rating discoverable", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 })
  await page.route("**/api/auth/me", route => route.fulfill({ json: { user: null } }))
  await page.goto("/me")
  const main = page.getByRole("main")
  await expect(main.getByRole("link", { name: "登录 / 注册" })).toHaveAttribute("href", "/login?next=%2Fme")
  await expect(main.getByRole("link", { name: "注册", exact: true })).toHaveAttribute("href", "/register?next=%2Fme")
  await expect(main.getByRole("link", { name: "给我的公司打分" })).toHaveAttribute("href", "/rate")
  await expect(page.getByRole("banner").getByRole("link", { name: /登录|注册/ })).toHaveCount(0)
  await main.getByRole("link", { name: "给我的公司打分" }).click()
  await expect(page.getByRole("banner").getByRole("link", { name: "登录" })).toHaveAttribute("href", "/login?next=%2Frate")
  await expect(page.getByRole("banner").getByRole("link", { name: "注册" })).toHaveAttribute("href", "/register?next=%2Frate")
})

test("private ratings load on demand, keep the first page on error and allow editing", async ({ page }) => {
  const user = { id: "rating-owner", displayName: "匿名成员", role: "user", trustLevel: 0 }
  await page.setViewportSize({ width: 320, height: 720 })
  await page.route("**/api/auth/me", route => route.fulfill({ json: { user } }))
  await page.route("**/api/me", route => route.fulfill({ json: {
    user, stats: { directionPoints: 0, nextLevelPoints: 100, streakDays: 0, helpedCount: 0 },
    dailyTasks: [], badges: [], myReviews: [], favoriteCompanies: [], verifications: [], invites: { total: 0, used: 0, unused: [] },
  } }))
  let requests = 0
  await page.route("**/api/me/ratings**", route => {
    requests++
    if (requests === 2) return route.fulfill({ status: 503, json: { error: "稍后再试" } })
    const more = route.request().url().includes("cursor=next")
    return route.fulfill({ json: {
      ratings: [{ companyId: more ? "b" : "a", companyName: more ? "第二家公司" : "很长很长的第一家公司名称用于模拟手机屏幕", stars: 4, updatedAt: "2026-12-16T00:00:00Z" }],
      nextCursor: more ? null : "next",
    } })
  })
  await page.goto("/me")
  const toggle = page.getByRole("button", { name: "我的打分", exact: true })
  await expect(toggle).toHaveAttribute("aria-expanded", "false")
  expect(requests).toBe(0)
  await toggle.click()
  const first = page.getByRole("link", { name: /第一家公司/ })
  await expect(first).toHaveAttribute("href", "/company/a/ratings")
  await page.getByRole("button", { name: "更多打分" }).click()
  await expect(first).toBeVisible()
  await page.getByRole("button", { name: /打分记录加载失败/ }).click()
  await expect(page.getByRole("link", { name: /第二家公司/ })).toHaveAttribute("href", "/company/b/ratings")
  await expect(first).toHaveCount(1)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await toggle.click()
  await expect(first).toBeHidden()
  await toggle.click()
  expect(requests).toBe(3)
  await expect(page.getByRole("heading", { name: "我的评价", exact: true })).toHaveCount(1)
})
