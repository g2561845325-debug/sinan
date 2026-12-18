// Run with the local preview server already running.
import test from "node:test"
import assert from "node:assert/strict"

const base = process.env.PREVIEW_ORIGIN || "http://127.0.0.1:3001"
async function get(path) {
  const response = await fetch(new URL(path, base))
  assert.equal(response.status, 200, path)
  return response.json()
}
const search = params => get("/api/companies/search?" + new URLSearchParams(params))
test("brand, ticker, legal name and regional search each lead to a working company", async () => {
  for (const [q, name] of [
    [" B 站 ", "哔哩哔哩"], ["微信", "腾讯"], ["招行", "招商银行"], ["ＢＯＥ", "京东方"],
    ["000002", "万科"], ["顺丰速运", "顺丰"], ["BOSS直聘", "看准科技"],
    ["DeepSeek", "深度求索"], ["Kimi", "月之暗面"], ["中国商飞", "中国商用飞机"],
    ["中国中铁一局", "中铁一局"], ["中铁１局", "中铁一局"], ["中铁一局集团有限公司", "中铁一局"],
    ["中国中铁", "中国中铁"], ["中铁十一局", "中铁十一局"], ["中建三局", "中建三局"],
    ["西安铁路局", "中国铁路西安局集团"], ["ISB", "北京顺义国际学校"], ["上海 SAS", "上海美国学校"],
    ["深国交", "深圳国际交流书院"], ["SIS", "深圳蛇口国际学校"], ["HKIS", "香港国际学校"],
    ["ASML", "阿斯麦上海"], ["Tesla", "特斯拉上海"], ["金拱门", "麦当劳中国"], ["Microsoft", "微软中国"],
  ]) {
    const { companies } = await search({ q })
    const company = companies[0]
    assert.equal(company.name, name, q)
    const detail = await get("/api/companies/" + company.id)
    assert.equal(detail.company.name, name)
    assert.equal(detail.company.reviewCount, 0)
    const listed = await search({ q, view: "directory" })
    assert.equal(listed.companies[0].id, company.id)
  }
})
test("schools and employers in China have searchable local profiles", async () => {
  const schools = await search({ q: "北京国际学校", view: "directory" })
  assert.ok(schools.total >= 15 && schools.companies.every(row => row.city === "北京"))
  const sh = await search({ q: "在华外企", city: "上海", view: "directory" })
  assert.ok(sh.total >= 49 && sh.companies.every(row => row.city === "上海"))
  for (const q of ["中国中铁一局", "ISB", "上海美国学校", "京东方", "招行", "微软中国"]) {
    const { companies: [row] } = await search({ q })
    const { company } = await get("/api/companies/" + row.id)
    assert.ok(company.description && company.website, q)
    assert.match(company.logoUrl, /^\/company-logos\//)
    const image = await fetch(new URL(company.logoUrl, base))
    assert.equal(image.status, 200)
    assert.match(image.headers.get("content-type"), /^image\//)
    assert.ok((await image.arrayBuffer()).byteLength > 0)
  }
})
test("school campuses, distinct abbreviations and consumer brands", async () => {
  for (const [name, terms] of [
    ["深圳国际预科书院", ["深国预", "SIFC", "Shenzhen International Foundation College", "深圳国际预科书院"]],
    ["剑桥文理与剑桥艺术中国（上海校区）", ["上海剑桥艺术与剑桥文理", "剑桥文理与剑桥艺术中国", "上海剑桥艺术", "上海剑桥文理", "CATS China", "CSVPA", "上海爱玛骏博专修学院有限公司"]],
  ]) {
    const hits = await Promise.all(terms.map(q => search({ q })))
    const school = hits[0].companies[0]
    assert.ok(hits.every(hit => hit.companies[0]?.id === school.id))
    assert.equal(school.name, name)
    assert.ok(school.website && school.description && school.englishName)
    assert.ok(school.logoUrl?.startsWith("/company-logos/"))
    assert.equal((await get("/api/companies/" + school.id)).company.name, name)
    assert.equal((await fetch(new URL(school.logoUrl, base))).status, 200)
  }
  for (const [q, expected] of [
    ["深国交", "深圳国际交流书院"], ["全季", "华住集团"], ["大润发", "高鑫零售"],
    ["瑞幸", "瑞幸咖啡"], ["深航", "深圳航空"], ["复星医药", "复星医药"],
  ]) {
    const result = await search({ q, view: "directory" })
    assert.equal(result.companies[0]?.name, expected, q)
  }
})
test("headcount boundary and priority categories", async () => {
  const { eligible, publicSize } = await import("../src/lib/server/directory/policy.mjs")
  assert.equal(eligible({ categories: ["上市公司"], employeeCount: 99, countSource: "eastmoney" }), false)
  assert.equal(eligible({ employeeCount: 100, countSource: "eastmoney" }), true)
  assert.equal(eligible({ employeeCount: 100 }), false)
  assert.equal(eligible({}), false)
  assert.equal(publicSize({ categories: ["国际学校"] }), null)
  for (const q of ["科新发展", "京沪高速铁路股份有限公司", "博浩数据信息技术（广州）有限公司"]) {
    assert.equal((await search({ q, view: "directory" })).total, 0, q)
  }
  assert.equal((await search({ q: "凤凰股份" })).companies[0].size, "100 人")
  assert.equal((await search({ q: "SIFC" })).companies[0].size, null)
  for (const [q, min] of [["央企", 101], ["上市公司", 5500], ["科技独角兽", 250], ["在华外企", 68]]) {
    assert.ok((await search({ q, view: "directory" })).total >= min, q)
  }
})
test("pagination, reviewed-only, city and no matches", async () => {
  const first = await search({ view: "directory" })
  const next = await search({ view: "directory", page: 2 })
  assert.ok(first.total >= 6000 && first.total < 10000)
  assert.equal(first.companies.length, 20)
  assert.equal(new Set([...first.companies, ...next.companies].map(c => c.id)).size, 40)
  const last = await search({ view: "directory", page: first.pages })
  assert.equal(last.companies.length, first.total - (first.pages - 1) * 20)
  const rated = await search({ view: "directory", rated: 1, sort: "score" })
  assert.equal(rated.total, first.rated)
  assert.ok(rated.companies.every(c => c.reviewCount > 0))
  const sh = await search({ view: "directory", city: "上海" })
  assert.ok(sh.total > 300 && sh.companies.every(c => c.city === "上海"))
  const missing = await search({ view: "directory", q: "no-company-test-ZZZ999" })
  assert.equal(missing.total, 0)
})
