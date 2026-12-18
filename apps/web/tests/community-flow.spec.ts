import { randomUUID } from "node:crypto"
import { test, expect } from "@playwright/test"
import { eq, inArray, isNotNull, and } from "drizzle-orm"
import { users } from "../src/db/schema/users"
import { anonymousProfiles } from "../src/db/schema/anonymous-profiles"
import { companyComments } from "../src/db/schema/company-comments"

test.skip(!process.env.DATABASE_URL || process.env.COMMUNITY_PREVIEW_LIVE !== "true", "Local preview database only")
test.setTimeout(150_000)

test("公司打分、全站信息流、回复和收藏在两个独立账号之间正确同步", async ({ browser, page, baseURL }, info) => {
  test.skip(info.project.name !== "chromium")
  const { db, pool } = await import("../src/db/client")
  const { signToken } = await import("../src/lib/server/auth")
  const company = "10000000-0000-4000-8000-000000000001"
  const second = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 } })
  const accounts = await db.insert(users).values([{ displayName: "Local test A" }, { displayName: "Local test B" }]).returning({ id: users.id })
  const ids = accounts.map(a => a.id)
  const content = "关于工作节奏的讨论 " + randomUUID().slice(0, 8)
  const reply = "我会跟团队约好共同的专注时间。"
  const path = "/company/" + company
  const endpoint = "/api/companies/" + company + "/ratings"
  const get = async (url: string) => (await page.request.get(url)).json()
  try {
    expect((await page.request.put(endpoint, { data: {} })).status()).toBe(401)
    for (const [index, context] of [page.context(), second].entries()) {
      const token = await signToken({ userId: ids[index], role: "user" })
      await context.addCookies([{ name: "auth_token", value: token, httpOnly: true, url: baseURL! }])
    }
    const before = (await get(endpoint)).summary.count
    await page.goto("/rate")
    await page.getByLabel("搜索我的公司").fill("字节跳动")
    await page.getByRole("button", { name: /字节跳动/ }).first().click()
    await expect(page).toHaveURL(path + "/ratings", { timeout: 25000 })
    await page.getByRole("button", { name: "在职员工" }).click()
    for (const name of ["总体评分", "薪酬值得", "成长空间", "直属领导", "加班真实度", "承诺兑现"]) {
      await page.getByRole("button", { name: name + " 4 星" }).click()
    }
    await page.getByRole("button", { name: /提交打分/ }).click()
    await expect(page.getByText("你的打分已计入")).toBeVisible({ timeout: 20000 })
    const rating = await get(endpoint)
    expect(rating.summary.count).toBe(before + 1)
    expect(rating.mine.stars).toBe(4)
    expect((await (await second.request.get(endpoint)).json()).mine).toBeNull()
    expect((await page.request.put(endpoint, { data: { ...rating.mine, stars: 7 } })).status()).toBe(400)
    const changed = await page.request.put(endpoint, { data: { ...rating.mine, stars: 5 } })
    expect((await changed.json()).summary.count).toBe(before + 1)
    await page.getByRole("link", { name: "去公司社区" }).click()
    await page.getByLabel("发布讨论").fill(content)
    await page.getByRole("button", { name: "发布", exact: true }).click()
    await expect(page.getByRole("article").filter({ hasText: content })).toBeVisible({ timeout: 20000 })
    const mobile = await second.newPage()
    await mobile.goto("/community")
    const post = mobile.getByRole("article").filter({ hasText: content }).first()
    await expect(post).toBeVisible({ timeout: 20000 })
    const feed = await get("/api/community?companyId=" + company)
    const item = feed.items.find((entry: { content: string }) => entry.content === content)
    expect(item).toBeTruthy()
    expect(JSON.stringify(item)).not.toContain(ids[0])
    expect((await second.request.delete("/api/community", { data: { id: item.id } })).status()).toBe(404)
    expect((await second.request.post("/api/community", { data: { content: reply, companyId: null, parentId: item.id, topic: "工作日常" } })).status()).toBe(404)
    await post.getByRole("button", { name: "点赞" }).click()
    await expect(post.getByRole("button", { name: "取消赞" })).toBeVisible()
    await post.getByRole("button", { name: "收藏帖子" }).click()
    await expect(post.getByRole("button", { name: "取消收藏帖子" })).toBeVisible()
    expect((await get("/api/community?tab=saved")).items).toHaveLength(0)
    await post.getByRole("button", { name: "回复 0" }).click()
    await mobile.getByLabel("写回复").fill(reply)
    await mobile.getByRole("button", { name: "回复", exact: true }).click()
    await expect(mobile.locator("article article p").filter({ hasText: reply })).toBeVisible({ timeout: 15000 })
    const thread = (await get("/api/community?thread=" + item.id)).items[0]
    expect(thread.replies).toBe(1)
    expect(thread.likes).toBe(1)
    expect(thread.saved).toBe(false)
    await page.goto(path)
    await expect(page.getByRole("article").filter({ hasText: content })).toBeVisible()
    expect((await page.request.delete("/api/community", { data: { id: item.id } })).status()).toBe(200)
    expect((await get("/api/community?thread=" + item.id)).items).toHaveLength(0)
    expect((await second.request.get("/api/community?parent=" + item.id)).status()).toBe(404)
    expect(await mobile.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  } finally {
    await second.close()
    const mine = inArray(companyComments.authorUserId, ids)
    await db.delete(companyComments).where(and(mine, isNotNull(companyComments.parentId)))
    await db.delete(companyComments).where(mine)
    await db.delete(anonymousProfiles).where(inArray(anonymousProfiles.userId, ids))
    for (const id of ids) await db.delete(users).where(eq(users.id, id))
    await pool.end()
  }
})
