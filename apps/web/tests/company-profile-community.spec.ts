import { expect, test } from "@playwright/test"

test("company profile keeps its identity and CBTI context across pages", async ({ page }) => {
  const id = "10000000-0000-4000-8000-000000000001"
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`/company/${id}`)
  await expect(page.getByRole("heading", { name: "字节跳动" })).toBeVisible()
  await expect(page.locator("header img[src*='company-logos']")).toBeVisible()
  await expect(page.getByTestId("company-cbti-panel")).toContainText("样本积累中")
  await expect(page.getByTestId("company-cbti-panel")).toContainText("至少 5 条")
  await expect(page.getByRole("heading", { name: "评分分布" })).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.getByRole("navigation", { name: "公司信息导航" }).getByRole("link", { name: "评分" }).click()
  await expect(page.getByRole("heading", { name: "字节跳动的评分" })).toBeVisible()
  await expect(page.getByTestId("company-cbti-panel")).toBeVisible()
})

test("public feed connects voting and discussion links to real review routes", async ({ page }) => {
  await page.route("**/api/reviews?sort=latest&limit=30", async (route) => route.fulfill({
    contentType: "application/json",
    body: JSON.stringify({ reviews: [{
      id: "review-live-1", companyId: "10000000-0000-4000-8000-000000000001",
      title: "团队协作体验", content: "这是公开评价的测试内容。", summary: null,
      directionScore: "8", recommendToJoin: true, employmentStatus: "current_employee",
      jobTitle: "产品经理", city: "北京", authorRole: "anonymous", authorLabel: "匿名员工",
      usefulCount: 2, isUsefulByCurrentUser: false, discussionCount: 1,
      status: "visible", createdAt: "2026-10-01T10:00:00.000Z", tags: [],
    }] }),
  }))
  await page.route("**/api/reviews/review-live-1/useful", async (route) => route.fulfill({
    contentType: "application/json",
    body: JSON.stringify({ usefulCount: 3, isUsefulByCurrentUser: true }),
  }))
  await page.goto("/community")
  await expect(page.getByRole("heading", { name: "团队协作体验" })).toBeVisible()
  await page.getByRole("button", { name: "点赞，当前 2 次" }).click()
  await expect(page.getByRole("button", { name: "点赞，当前 3 次" })).toHaveAttribute("aria-pressed", "true")
  await expect(page.getByRole("link", { name: "查看 1 条讨论" })).toHaveAttribute("href", /review-live-1#followups/)
})

test("review discussion supports moderated posting and useful votes", async ({ page }) => {
  const discussion = {
    id: "discussion-live-1", reviewId: "review-1", companyId: "northstar-tech",
    type: "question", authorRole: "anonymous", authorLabel: "匿名用户",
    content: "这个岗位的节奏如何？", status: "visible", usefulCount: 1,
    replyCount: 0, tags: [], visibleToPublic: true, participatesInRanking: true,
    score: null, createdAt: "2026-10-01T10:00:00.000Z",
    updatedAt: "2026-10-01T10:00:00.000Z", reviewedAt: null,
  }
  await page.route("**/api/reviews/review-1/discussions?**", async (route) => route.fulfill({
    contentType: "application/json",
    body: JSON.stringify({ publicDiscussions: [discussion], myDiscussions: [], nextCursor: null }),
  }))
  await page.route("**/api/reviews/review-1/discussions", async (route) => route.fulfill({
    contentType: "application/json", status: 201,
    body: JSON.stringify({ message: "内容已提交，等待审核", discussion: { ...discussion, status: "pending_review" } }),
  }))
  await page.route("**/api/review-discussions/discussion-live-1/useful", async (route) => route.fulfill({
    contentType: "application/json",
    body: JSON.stringify({ usefulCount: 2, isUsefulByCurrentUser: true }),
  }))
  await page.goto("/company/northstar-tech/reviews/review-1")
  await expect(page.getByRole("heading", { name: "讨论与追问" })).toBeVisible()
  await expect(page.getByText("这个岗位的节奏如何？")).toBeVisible()
  await page.getByRole("button", { name: "点赞讨论，当前 1 次" }).click()
  await expect(page.getByRole("button", { name: "点赞讨论，当前 2 次" })).toHaveAttribute("aria-pressed", "true")
  await page.getByRole("textbox", { name: "讨论内容" }).fill("我也想了解成长机会。")
  await page.getByRole("button", { name: "发布", exact: true }).click()
  await expect(page.getByText("内容已提交，等待审核")).toBeVisible()
})
