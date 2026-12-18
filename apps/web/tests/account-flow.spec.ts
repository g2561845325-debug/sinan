import { randomInt, randomUUID } from "node:crypto"
import { expect, test } from "@playwright/test"
import { eq, inArray } from "drizzle-orm"

import { users } from "../src/db/schema/users"

// Run against a local PostgreSQL preview with the company directory imported.
test.skip(!process.env.DATABASE_URL || process.env.INVITE_REQUIRED !== "false", "Requires an open registration test database")
test.setTimeout(120_000)

test("注册、收藏、重新登录和更改密码均使用独立的数据库账号", async ({ page, browser, baseURL }) => {
  test.skip(test.info().project.name !== "chromium", "Already exercises a second mobile viewport")
  const { db, pool } = await import("../src/db/client")
  const accountIds: string[] = []
  const password = randomUUID()
  const email = "e2e-" + randomUUID() + "@example.invalid"
  const phone = "199" + randomInt(10000000, 100000000)
  const companyId = "10000000-0000-4000-8000-000000000001"
  const second = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 } })
  try {
    await page.goto("/company/" + companyId)
    await page.getByRole("button", { name: "收藏字节跳动" }).click()
    await page.getByRole("link", { name: "注册", exact: true }).click()
    await page.getByLabel("邮箱", { exact: true }).fill(email.toUpperCase())
    await page.getByLabel("密码", { exact: true }).fill(password)
    await page.getByLabel("确认密码", { exact: true }).fill(password)
    await page.getByRole("button", { name: "注册", exact: true }).click()
    await expect(page).toHaveURL("/company/" + companyId, { timeout: 25_000 })
    const me = async () => (await (await page.request.get("/api/auth/me")).json()).user
    const user = await me()
    accountIds.push(user.id)
    expect(user.displayName).not.toContain("e2e-")
    const [row] = await db.select().from(users).where(eq(users.id, user.id))
    expect(row.email).toBe(email)
    expect(row.passwordHash).not.toEqual(password)
    const cookie = (await page.context().cookies()).find(item => item.name === "auth_token")!
    expect(cookie.httpOnly).toBeTruthy()
    await page.reload()
    await page.getByRole("button", { name: "收藏字节跳动" }).click()
    await expect(page.getByRole("button", { name: "取消收藏字节跳动" })).toBeVisible()

    const mobile = await second.newPage()
    await mobile.goto("/register")
    await mobile.getByRole("button", { name: "手机号" }).click()
    await mobile.getByLabel("手机号", { exact: true }).fill(phone)
    await mobile.getByLabel("密码", { exact: true }).fill(password)
    await mobile.getByLabel("确认密码", { exact: true }).fill(password)
    await mobile.getByRole("button", { name: "注册", exact: true }).click()
    await expect(mobile).toHaveURL("/")
    const other = (await (await second.request.get("/api/auth/me")).json()).user
    accountIds.push(other.id)
    expect(other.id).not.toBe(user.id)
    expect(await (await second.request.get("/api/me/favorites")).json()).toEqual([])
    await second.request.post("/api/auth/logout")
    expect((await second.request.post("/api/auth/login", { data: { phone, password } })).status()).toBe(200)

    await page.getByRole("link", { name: "我的账户" }).click()
    await page.getByTestId("me-toggle-favorites").click()
    await expect(page.getByTestId("me-my-favorites")).toContainText("字节跳动")
    await page.getByRole("button", { name: "退出登录" }).click()
    await expect(page).toHaveURL("/")
    expect(await me()).toBeNull()
    const replay = await page.request.get("/api/auth/me", { headers: { Authorization: "Bearer " + cookie.value } })
    expect((await replay.json()).user).toBeNull()
    await page.goto("/settings/account")
    await page.getByLabel("邮箱", { exact: true }).fill(email)
    await page.getByLabel("密码", { exact: true }).fill(password)
    await page.getByRole("button", { name: "登录", exact: true }).click()
    await expect(page).toHaveURL("/settings/account")
    expect((await me()).id).toBe(user.id)
    const old = (await page.context().cookies()).find(item => item.name === "auth_token")!
    const newPassword = randomUUID()
    await page.getByLabel("当前密码", { exact: true }).fill(password)
    await page.getByLabel("新密码", { exact: true }).fill(newPassword)
    await page.getByLabel("确认新密码", { exact: true }).fill(newPassword)
    await page.getByRole("button", { name: "修改并重新登录" }).click()
    await expect(page).toHaveURL(/\/login\?next=/)
    expect((await (await page.request.get("/api/auth/me", { headers: { Authorization: "Bearer " + old.value } })).json()).user).toBeNull()
    const login = (value: string) => page.request.post("/api/auth/login", { data: { email, password: value } })
    expect((await login(password)).status()).toBe(401)
    expect((await login(newPassword)).status()).toBe(200)
    expect((await (await page.request.get("/api/me/favorites")).json())[0].companyId).toBe(companyId)
    expect((await page.request.put("/api/me/favorites", { data: { companyId, saved: false } })).status()).toBe(200)
    expect(await (await page.request.get("/api/me/favorites")).json()).toEqual([])
  } finally {
    await second.close()
    if (accountIds.length) await db.delete(users).where(inArray(users.id, accountIds))
    await pool.end()
  }
})
