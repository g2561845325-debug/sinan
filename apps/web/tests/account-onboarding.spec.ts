import { expect, test } from "@playwright/test"

for (const inviteRequired of [true, false]) {
test(`email registration opens from mobile navigation and lands on an editable personal page (invite=${inviteRequired})`, async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 375, height: 900 })
  const user = { id: "account-fixture", displayName: "新用户", role: "user", trustLevel: 0 }
  let registered: Record<string, unknown> | undefined
  let saved: Record<string, unknown> | undefined
  await page.route("**/api/auth/me", (route) => route.fulfill({ json: { user: null } }))
  await page.route("**/api/config/register", (route) => route.fulfill({ json: { inviteRequired, emailDeliveryAvailable: true } }))
  await page.route("**/api/auth/register-code", async (route) => {
    expect(route.request().postDataJSON()).toEqual({ email: "person@example.test", ...(inviteRequired ? { inviteCode: "TESTABCD" } : {}) })
    await route.fulfill({ status: 202, json: { message: "验证码已发送", retryAfter: 60 } })
  })
  await page.route("**/api/auth/register", (route) => {
    registered = route.request().postDataJSON()
    return route.fulfill({ status: 201, json: { user } })
  })
  await page.route("**/api/me", (route) => route.fulfill({ json: {
    user: { ...user, reputationScore: 0 }, stats: { directionPoints: 0, nextLevelPoints: 100, streakDays: 0, helpedCount: 0 },
    dailyTasks: [], badges: [], myReviews: [], favoriteCompanies: [], verifications: [], invites: { total: 0, used: 0, unused: [] },
  } }))
  await page.route("**/api/me/profile", (route) => {
    saved = route.request().postDataJSON()
    return route.fulfill({ json: { updated: true, pendingReview: [] } })
  })
  await page.goto("/")
  await page.getByRole("button", { name: "社区菜单", exact: true }).click()
  await page.getByRole("link", { name: "注册", exact: true }).click()
  await expect(page).toHaveURL(/\/register$/)
  await page.getByRole("textbox", { name: "邮箱", exact: true }).fill("Person@Example.test")
  if (inviteRequired) await page.getByLabel("邀请码", { exact: true }).fill("TESTABCD")
  else await expect(page.getByLabel("邀请码", { exact: true })).toHaveCount(0)
  await page.getByRole("button", { name: "获取验证码" }).click()
  await expect(page.getByRole("status")).toContainText("验证码已发送")
  await expect(page.getByRole("button", { name: /秒后重发/ })).toBeDisabled()
  await page.getByRole("textbox", { name: "邮箱验证码", exact: true }).fill("135790")
  await page.getByLabel("密码", { exact: true }).fill("RegistrationTest123!")
  await page.getByLabel("确认密码", { exact: true }).fill("RegistrationTest123!")
  await page.screenshot({ path: testInfo.outputPath("email-register-375.png"), fullPage: true })
  await page.getByRole("button", { name: "注册", exact: true }).click()
  await expect(page).toHaveURL(/\/me$/)
  expect(registered).toEqual({ email: "person@example.test", verificationCode: "135790", password: "RegistrationTest123!", ...(inviteRequired ? { inviteCode: "TESTABCD" } : {}) })
  await expect(page.getByRole("heading", { name: "个人主页", exact: true })).toBeVisible()
  await expect(page.getByRole("link", { name: "个人主页", exact: true })).toBeVisible()
  await page.getByRole("button", { name: /编辑个人资料/ }).click()
  await page.getByLabel("昵称", { exact: true }).fill("新的昵称")
  await page.getByRole("button", { name: "保存资料", exact: true }).click()
  await expect(page.getByText("资料已保存", { exact: true })).toBeVisible()
  expect(saved?.displayName).toBe("新的昵称")
  await expect(page.getByRole("link", { name: "账号与数据", exact: true }).first()).toHaveAttribute("href", "/settings/account")
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.screenshot({ path: testInfo.outputPath("personal-page-375.png"), fullPage: true })
})
}

test("a failed email delivery is actionable and never claims a code was sent", async ({ page }) => {
  await page.route("**/api/auth/me", (route) => route.fulfill({ json: { user: null } }))
  await page.route("**/api/config/register", (route) => route.fulfill({ json: { inviteRequired: false, emailDeliveryAvailable: true } }))
  await page.route("**/api/auth/register-code", (route) => route.fulfill({ status: 503, json: { error: "验证码发送失败，请稍后重试" } }))
  await page.goto("/register")
  await page.getByRole("textbox", { name: "邮箱", exact: true }).fill("person@example.test")
  await page.getByRole("button", { name: "获取验证码" }).click()
  await expect(page.locator("form").getByRole("alert")).toHaveText("验证码发送失败，请稍后重试")
  await expect(page.getByText("验证码已发送，请查看邮箱", { exact: true })).toHaveCount(0)
  await expect(page.getByRole("button", { name: "获取验证码" })).toBeEnabled()
})

test("an unavailable mail provider is visible and does not accept registration", async ({ page }) => {
  await page.route("**/api/auth/me", (route) => route.fulfill({ json: { user: null } }))
  await page.route("**/api/config/register", (route) => route.fulfill({ json: { inviteRequired: true, emailDeliveryAvailable: false } }))
  await page.goto("/register")
  await expect(page.getByText("邮箱验证暂不可用，请稍后再试。", { exact: true })).toBeVisible()
  await expect(page.getByRole("button", { name: "获取验证码" })).toBeDisabled()
  await expect(page.getByRole("button", { name: "注册", exact: true })).toBeDisabled()
})

test("registration checks delivery before enabling a form and retries without losing an invitation", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.route("**/api/auth/me", route => route.fulfill({ json: { user: null } }))
  let availability: "failure" | "offline" | "online" = "failure"
  await page.route("**/api/config/register", route => availability === "failure"
    ? route.fulfill({ status: 503, json: {} })
    : route.fulfill({ json: { inviteRequired: true, emailDeliveryAvailable: availability === "online" } }))
  await page.goto("/register?invite=TESTABCD&next=%2Fcompany%2Fexample%2Fratings")
  const main = page.getByRole("main")
  await expect(main.getByRole("alert")).toContainText("暂时无法加载")
  await expect(main.getByLabel("邮箱", { exact: true })).toHaveCount(0)
  const retry = main.getByRole("button", { name: "重新检查" })
  availability = "offline"
  await retry.click()
  await expect(main.getByText("邮箱验证暂不可用，请稍后再试。")).toBeInViewport()
  await expect(main.getByRole("link", { name: "已有账号登录" })).toHaveAttribute("href", "/login?next=%2Fcompany%2Fexample%2Fratings")
  await expect(main.getByLabel("邮箱", { exact: true })).toBeDisabled()
  await expect(main.getByLabel("密码", { exact: true })).toHaveCount(0)
  availability = "online"
  await retry.click()
  await expect(main.getByLabel("邀请码", { exact: true })).toHaveValue("TESTABCD")
  await expect(main.getByRole("button", { name: "获取验证码" })).toBeEnabled()
  await expect(main.getByRole("link", { name: "登录", exact: true })).toHaveAttribute("href", "/login?next=%2Fcompany%2Fexample%2Fratings")
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

test("a guest can return to the original task from recovery and see field errors on an empty attempt", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.route("**/api/auth/me", route => route.fulfill({ json: { user: null } }))
  const main = page.getByRole("main")
  for (const [destination, label] of [
    ["/company/example/ratings", "登录后继续给公司打分"],
    ["/company/example/community?compose=1&draft=test", "登录后继续编辑帖子"],
    ["/community/example?draft=test", "登录后继续编辑回复"],
  ]) {
    const login = "/login?next=" + encodeURIComponent(destination)
    await page.goto(login)
    await expect(main.getByText(label)).toBeVisible()
    await main.getByRole("link", { name: "忘记密码？" }).click()
    const back = main.getByRole("link", { name: "返回登录" })
    await expect(back).toHaveAttribute("href", login)
    await back.click()
    await expect(main.getByText(label)).toBeVisible()
  }
  await main.getByRole("button", { name: "登录", exact: true }).click()
  await expect(main.getByText("请输入邮箱", { exact: true })).toBeVisible()
  await expect(main.getByText("请输入密码", { exact: true })).toBeVisible()
  const password = main.getByLabel("密码", { exact: true })
  await expect(password).toHaveAttribute("type", "password")
  await main.getByRole("button", { name: "显示密码" }).click()
  await expect(password).toHaveAttribute("type", "text")
  await main.getByRole("button", { name: "隐藏密码" }).click()
  await expect(password).toHaveAttribute("type", "password")
  await page.goto("/forgot-password?next=%2F%2Fexample.invalid")
  await expect(main.getByRole("link", { name: "返回登录" })).toHaveAttribute("href", "/login?next=%2F")
})
