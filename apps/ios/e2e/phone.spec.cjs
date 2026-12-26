const { test, expect } = require("@playwright/test")
const path = require("node:path")

const build = path.resolve(__dirname, "../.build/web-test")
const id = "10000000-0000-4000-8000-000000000002"
const company = {
  id, name: "示例公司", shortName: "示例公司", city: "上海", industry: "软件", employeeStars: 4.6, ratingCount: 4,
  reviewStatus: "reviewable", claimedStatus: "unclaimed", source: "platform_seed", verifiedIdentityCount: 0,
  createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-02T00:00:00Z",
  legalRepresentative: null, registeredAddress: null, unifiedSocialCreditCode: null, registeredName: null,
  englishName: null, aliases: null, size: null, financingStage: null, website: null, logoUrl: null,
  description: null, businessStatus: null, foundedDate: null,
}
const member = { id: "member", displayName: "测试成员", role: "user", trustLevel: 0 }
const empty = { posts: [], nextCursor: null }
const period = { label: "本月", leaders: [] }

// Serve the Expo export in memory and intercept every request, including writes.
// This suite never uses the configured deployment, credentials or a real mailbox.
async function phone(page, respond = () => undefined) {
  const errors = []
  page.on("pageerror", error => errors.push(error.message))
  let user = null
  const headers = {
    "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, PUT, POST, PATCH",
    "Access-Control-Allow-Headers": "authorization, content-type, x-sinan-client",
  }
  await page.route("**/*", async route => {
    const request = route.request()
    const url = new URL(request.url())
    if (url.pathname.startsWith("/api/")) {
      if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers })
      if (url.pathname === "/api/auth/login") {
        user = member
        return route.fulfill({ json: { user, token: "test-only" }, headers })
      }
      const custom = respond(url, request)
      if (custom) return route.fulfill({ headers, ...custom })
      const get = {
        "/api/auth/me": { user },
        "/api/config/register": { inviteRequired: true, emailDeliveryAvailable: false },
        "/api/companies/search": { companies: [company], total: 1, cities: ["上海"], nextPage: null },
        "/api/companies/leaderboard": { year: period, month: period },
        ["/api/companies/" + id]: { company },
        "/api/forum/posts": empty,
        "/api/forum/follows": { companyIds: [] },
        "/api/forum/notifications": { unreadCount: 0, items: [], nextCursor: null },
      }
      if (request.method() === "GET" && Object.hasOwn(get, url.pathname)) return route.fulfill({ json: get[url.pathname], headers })
      errors.push(request.method() + " " + url.pathname)
      return route.abort()
    }
    if (url.origin !== "https://app.example.test") return route.abort()
    if (request.isNavigationRequest()) return route.fulfill({ path: path.join(build, "index.html") })
    if (!url.pathname.startsWith("/_expo/") && !url.pathname.startsWith("/assets/")) return route.abort()
    return route.fulfill({ path: path.join(build, url.pathname) })
  })
  return errors
}

const button = (page, name) => page.getByRole("button", { name, exact: true })
const tab = (page, name) => page.getByRole("tab", { name, exact: true })
async function signIn(page) {
  await page.getByRole("textbox", { name: "邮箱", exact: true }).fill("member@example.test")
  await page.getByPlaceholder("至少 8 位字符").fill("only-for-local-tests")
  await button(page, "登录").click()
}

test("registration unavailable preserves the previous tab and appearance", async ({ page }) => {
  const errors = await phone(page)
  await page.goto("/")
  await tab(page, "我的").click()
  const appearance = page.getByLabel("深色模式", { exact: true })
  await expect(appearance).toBeChecked()
  await appearance.click({ force: true })
  await expect(appearance).not.toBeChecked()
  await page.reload()
  await expect(appearance).not.toBeChecked()
  await button(page, "注册").click()
  await expect(page.getByText(/暂时无法发送邮箱验证码/)).toBeVisible()
  await expect(button(page, "获取验证码")).toHaveCount(0)
  await button(page, "‹ 返回").click()
  await expect(page).toHaveURL(/\/me$/)
  await expect(tab(page, "我的")).toHaveAttribute("aria-selected", "true")
  expect(errors).toEqual([])
})

test("rating survives login cancellation, deliberate recovery, retry and community handoff", async ({ page }) => {
  const writes = []
  const errors = await phone(page, (url, request) => {
    if (!url.pathname.endsWith("/ratings")) return
    if (request.method() === "PUT") {
      writes.push(request.postDataJSON())
      if (writes.length === 1) return { status: 503, json: { error: "本次未保存" } }
    }
    return { json: { mine: writes.at(-1) ?? null, summary: { stars: 4.6, count: 4 } } }
  })
  await page.goto("/company/" + id + "/ratings")
  await button(page, "前员工").click()
  await button(page, "总体评分 3 星").click()
  await button(page, "薪酬值得 4 星").click()
  await button(page, "登录后打分").click()
  await button(page, "‹ 返回").click()
  await expect(page.getByText("已选 3 / 7")).toBeVisible()
  await button(page, "登录后打分").click()
  await signIn(page)
  await button(page, "恢复草稿").click()
  await expect(page.getByText("已选 3 / 7")).toBeVisible()
  await expect(button(page, "提交打分")).toBeDisabled()
  for (const label of ["成长空间", "直属领导", "加班真实度", "承诺兑现"]) await button(page, label + " 4 星").click()
  expect(writes).toHaveLength(0)
  await button(page, "提交打分").click()
  await expect(page.getByText("本次未保存")).toBeVisible()
  await button(page, "提交打分").click()
  await expect(page.getByText("你的打分已计入")).toBeVisible()
  expect(writes).toHaveLength(2)
  expect(writes[0]).toEqual(writes[1])
  expect(writes[0]).toMatchObject({ stars: 3, role: "former_employee", dimensions: { growth: 4 } })
  await button(page, "去公司社区").click()
  await expect(page).toHaveURL(new RegExp("community\\?.*companyId=" + id))
  expect(errors).toEqual([])
})

test("the inbox distinguishes malformed data from empty results and confirms read receipts", async ({ page }) => {
  const writes = []
  const reply = {
    id: "notice", title: "第一条消息", postId: "post", replyId: "reply", feedback: null,
    status: "visible", kind: "reply", readAt: null, createdAt: "2026-01-01T00:00:00Z",
  }
  let reads = 0
  const errors = await phone(page, (url, request) => {
    if (url.pathname === "/api/auth/me") return { json: { user: member } }
    if (!url.pathname.endsWith("/forum/notifications")) return
    if (request.method() === "PATCH") {
      writes.push(request.postDataJSON())
      return { json: { ok: writes.length > 1 } }
    }
    if (url.searchParams.has("count")) return { json: { unreadCount: 2 } }
    if (++reads === 1) return { json: { items: [], unreadCount: -1, nextCursor: null } }
    if (url.searchParams.get("cursor") === "older") return {
      json: { items: [{ ...reply, id: "notice-2", title: "第二条消息", kind: "moderation", replyId: null, status: "rejected", feedback: "privacy" }], unreadCount: 2, nextCursor: null },
    }
    return { json: { items: [reply], unreadCount: 2, nextCursor: "older" } }
  })
  await page.goto("/me")
  await page.getByRole("link", { name: /消息与审核结果/ }).click()
  await button(page, "重新加载消息").click()
  await button(page, "更早的消息").click()
  await expect(page.getByText(/移除姓名/)).toBeVisible()
  await button(page, "标为已读，第一条消息").click()
  await button(page, "重试标为已读").click()
  await expect(page.getByRole("link", { name: /^已读，.*第一条消息/ })).toBeVisible()
  await button(page, "全部标为已读").click()
  await expect(page.getByText("全部已读", { exact: true })).toBeVisible()
  expect(writes).toEqual([{ id: "notice" }, { id: "notice" }, { all: true }])
  expect(errors).toEqual([])
})

test("a second-page alert opens the exact reply once, then checks identity on return", async ({ page }) => {
  let owner = "first"
  const reads = []
  const notices = ["first", "target"].map((key, i) => ({
    id: key, title: i ? "第二页的通知" : "第一页的通知", postId: "original", replyId: "reply-" + key,
    kind: "reply", status: "visible", feedback: null, readAt: null, createdAt: "2026-01-01T00:00:00Z",
  }))
  const post = {
    id: "original", companyId: id, companyName: company.name, category: "question", title: "我的帖子",
    content: "原帖内容", status: "visible", authorLabel: "匿名", isMine: true, createdAt: notices[0].createdAt,
    usefulCount: 0, replyCount: 1, isUseful: false,
  }
  const reply = { id: "reply-target", content: "需要定位的回复", status: "visible", isMine: false, authorLabel: "匿名成员" }
  const errors = await phone(page, (url, request) => {
    if (url.pathname === "/api/auth/me") return { json: { user: { ...member, id: owner } } }
    if (url.pathname.endsWith("/forum/notifications")) {
      if (request.method() === "PATCH") {
        const target = request.postDataJSON().id
        reads.push(target)
        notices.find(item => item.id === target).readAt = "2026-01-02T00:00:00Z"
        return { json: { ok: true } }
      }
      if (owner !== "first") return { json: { unreadCount: 0, items: [], nextCursor: null } }
      const later = url.searchParams.has("cursor")
      return { json: { items: [notices[later ? 1 : 0]], unreadCount: 2 - reads.length, nextCursor: later ? null : "page2" } }
    }
    if (url.pathname.endsWith("/forum/posts/original") && url.searchParams.get("replyId") === reply.id) {
      return { json: { post, replies: [reply], focusedReply: reply, myReplies: [], nextCursor: null } }
    }
  })
  await page.goto("/notifications")
  await button(page, "更早的消息").click()
  await page.getByRole("link", { name: /第二页的通知/ }).click()
  await expect(page.getByText(reply.content, { exact: true })).toHaveCount(1)
  await button(page, "返回").click()
  await expect(page.getByRole("link", { name: /^已读，.*第二页的通知/ })).toBeVisible()
  expect(reads).toEqual(["target"])
  await page.getByRole("link", { name: /第二页的通知/ }).click()
  await expect(page.getByText(reply.content, { exact: true })).toBeVisible()
  owner = "another"
  await button(page, "返回").click()
  await expect(page.getByText(/还没有.*消息/)).toBeVisible()
  await expect(page.getByText("第二页的通知")).toHaveCount(0)
  expect(reads).toEqual(["target"])
  expect(errors).toEqual([])
})

test("recovery reports an unavailable mailbox and returns to the original sign-in intent", async ({ page }) => {
  const requests = []
  const errors = await phone(page, (url, request) => {
    if (url.pathname.endsWith("/auth/forgot-password")) {
      requests.push(request.postDataJSON())
      return requests.length === 1 ? { status: 503, json: { error: "邮件找回暂不可用，请稍后再试" } }
        : { status: 202, json: { message: "如有对应账号，请查收重置链接" } }
    }
  })
  await page.goto("/login?next=%2Fnotifications")
  await page.getByRole("textbox", { name: "邮箱", exact: true }).fill("Member@example.test")
  await button(page, "忘记密码？").click()
  await button(page, "发送重置链接").click()
  await expect(page.getByText("邮件找回暂不可用，请稍后再试")).toBeVisible()
  await button(page, "发送重置链接").click()
  await expect(page.getByText("如有对应账号，请查收重置链接")).toBeVisible()
  expect(requests).toEqual([{ email: "member@example.test" }, { email: "member@example.test" }])
  await button(page, "返回登录").click()
  await expect(page.getByText("登录后查看回复和审核结果")).toBeVisible()
  await signIn(page)
  await expect(page).toHaveURL(/\/notifications$/)
  expect(errors).toEqual([])
})

test("company lookup restores the expanded monthly leaderboard and avoids a second request", async ({ page }) => {
  let boards = 0
  const leaders = Array.from({ length: 20 }, (_, index) => ({
    ...company, id: "sample-" + index, name: "样本" + (index + 1), score: 4, reviewCount: 3,
  }))
  const errors = await phone(page, url => {
    if (url.pathname === "/api/companies/leaderboard") {
      boards++
      return { json: { year: { label: "年度", leaders: leaders.slice(0, 8) }, month: { label: "本月", leaders } } }
    }
    if (url.pathname === "/api/companies/search" && url.searchParams.get("q")) {
      return { json: { companies: [], cities: ["上海"], total: 0, nextPage: null } }
    }
  })
  await page.goto("/search")
  await button(page, "本月").click()
  await expect(page.getByRole("link", { name: /^第 [0-9]+ 名/ })).toHaveCount(5)
  await page.getByText("查看前 20 名", { exact: true }).click()
  await expect(page.getByRole("link", { name: /^第 [0-9]+ 名/ })).toHaveCount(20)
  const field = page.getByRole("textbox", { name: "搜索公司" })
  await field.fill("不存在的样本")
  await expect(page.getByText("没有匹配的公司")).toBeVisible()
  await button(page, "清空搜索").click()
  await expect(field).toHaveValue("")
  await expect(button(page, "本月")).toHaveAttribute("aria-pressed", "true")
  await expect(page.getByRole("link", { name: /^第 [0-9]+ 名/ })).toHaveCount(20)
  expect(boards).toBe(1)
  expect(errors).toEqual([])
})
