import { expect, test, type Page } from "@playwright/test"

const company = (id: string, name: string) => ({
  id, name, shortName: name, industry: "互联网", city: "杭州",
  directionScore: 8, recommendationRate: 90, reviewCount: 12,
})
const catalog = [company("a", "测试公司甲"), company("b", "测试公司乙")]

async function isolateApis(page: Page) {
  await page.route("**/api/**", (route) => route.fulfill({ json: { user: null } }))
}

test("homepage server renders the first list and fetches the recent list only once", async ({ page }) => {
  await isolateApis(page)
  // Count completed transfers. React strict mode can cancel a dev-only first mount.
  const requests: URL[] = []
  page.on("requestfinished", request => {
    const url = new URL(request.url())
    if (url.pathname === "/api/companies/search") requests.push(url)
  })
  await page.route("**/api/companies/search**", (route) => {
    return route.fulfill({ json: { companies: catalog, total: catalog.length, rated: 2, cities: ["杭州"], page: 1, pages: 1 } })
  })
  const response = await page.goto("/")
  expect(await response!.text()).toContain('data-testid="company-feed-item"')
  await expect(page.getByTestId("company-feed-item").first()).toBeVisible()
  expect(requests).toHaveLength(0)
  const latest = page.getByRole("button", { name: "最新收录" })
  await latest.click()
  const result = page.getByRole("link", { name: "查看测试公司甲" })
  await expect(result).toBeVisible()
  await page.getByRole("button", { name: "推荐公司" }).click()
  await expect(result).toHaveCount(0)
  await latest.click()
  await expect(result).toBeVisible()
  expect(requests).toHaveLength(1)
  expect(requests[0].searchParams.get("sort")).toBe("recent")
  expect(requests[0].searchParams.get("view")).toBe("home")
  const search = page.getByRole("search")
  await search.getByRole("searchbox").fill("测试公司甲")
  await search.getByRole("button", { name: "搜索", exact: true }).click()
  await expect(page).toHaveURL("/companies?q=" + encodeURIComponent("测试公司甲"))
  await expect(page.getByTestId("company-directory")).toBeVisible()
  await expect(page.getByRole("heading", { name: "测试公司甲" })).toBeVisible()
  expect(requests).toHaveLength(2)
  expect(requests[1].searchParams.get("q")).toBe("测试公司甲")
})

test("slow searches keep previous cards visible and clearing removes the results", async ({ page }) => {
  await isolateApis(page)
  let finishSecond!: () => void
  const secondGate = new Promise<void>((resolve) => { finishSecond = resolve })
  await page.route("**/api/companies/search**", async (route) => {
    const q = new URL(route.request().url()).searchParams.get("q")
    if (q === "第二次") await secondGate
    await route.fulfill({ json: { companies: q === "第二次" ? [catalog[1]] : [catalog[0]] } })
  })
  try {
    await page.goto("/search")
    const input = page.getByPlaceholder("公司名、品牌或股票代码")
    await input.fill("第一次")
    await input.press("Enter")
    await expect(page.getByRole("heading", { name: "测试公司甲" })).toBeVisible()
    await expect(page.getByRole("status")).toHaveCount(0)

    await input.fill("第二次")
    await input.press("Enter")
    await expect(page.getByRole("status")).toContainText("正在更新搜索结果")
    await expect(page.getByRole("heading", { name: "测试公司甲" })).toBeVisible()
    await expect(page.getByText("没有找到这家公司", { exact: true })).toHaveCount(0)
    finishSecond()
    await expect(page.getByRole("heading", { name: "测试公司乙" })).toBeVisible()

    await input.fill("")
    await input.press("Enter")
    await expect(page.getByRole("heading", { name: "测试公司乙" })).toHaveCount(0)
    await expect(page.getByRole("status")).toHaveCount(0)
  } finally {
    finishSecond()
  }
})
