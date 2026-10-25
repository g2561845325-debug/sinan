import { expect, test } from "@playwright/test"

for (const width of [390, 1440]) {
  test(`company directory and community remain usable at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    const errors: string[] = []
    page.on("pageerror", (error) => errors.push(error.message))

    await page.goto("/companies")
    const directory = page.getByTestId("company-directory")
    await expect(page.getByRole("heading", { name: "年度公司评分榜" })).toBeVisible()
    await expect(page.getByLabel("更多公司").getByRole("link").first()).toBeVisible()
    await page.getByRole("button", { name: "本月", exact: true }).click()
    await expect(page.getByRole("heading", { name: "本月公司评分榜" })).toBeVisible()
    await expect(directory.getByTestId("company-directory-item").first()).toBeVisible()
    await expect(directory.getByTestId("company-directory-item").first()).toContainText("暂无评价")
    await expect(directory.getByTestId("company-directory-item").filter({ hasText: "字节跳动" }).locator("img")).toHaveAttribute("src", /company-logos/)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)

    await page.goto("/community")
    await expect(page.getByText("以下为产品演示讨论，非实时用户发言")).toBeVisible()
    await expect(page.locator("article").first()).toBeVisible()
    await page.getByRole("button", { name: "追问" }).click()
    await expect(page.getByRole("button", { name: "追问" })).toHaveAttribute("aria-pressed", "true")
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    expect(errors).toEqual([])
  })
}
