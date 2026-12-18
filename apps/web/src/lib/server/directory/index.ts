import type { CompanyListItem } from "@/lib/types"
import { curatedCompanyFacts, getCuratedCompany } from "@/lib/curated-companies"
import imported from "./companies.json"
import existing from "./existing.json"
import { directoryTerms, eligible, publicSize } from "./policy.mjs"

type Eligibility = {
  employeeCount?: number
  countSource?: string
  countQualifier?: string
  categories?: string[]
  stock?: string
}
type Entry = Eligibility & {
  id: string
  name: string
  registeredName?: string
  website?: string
  logoUrl?: string
  description?: string
  englishName?: string
  aliases?: string[]
  city: string
  industry: string
  origin: string
  district?: string
}

const sources: Record<string, [string, string]> = {
  szCourses: ["深圳国际学校及课程项目 · 分区名录", "https://www.quzexiao.com/articles/shenzhen-international-schools-curriculum-fees-boarding-guide"],
  shCourses: ["上海市教育考试院 · 2026 年国际课程班及中外合作办学", "https://www.shmeea.edu.cn/download/20260529/8.pdf"],
  dining: ["中国烹饪协会 · 2025 年餐饮企业名单", "https://resource.emagecompany.com/entertainments/2025repast100.html"],
  retail: ["中国连锁经营协会 · 2026 年连锁零售企业名单", "https://www.euobiz.cn/retail/china-chain-top100-2026.html"],
  pharma: ["2025 年度中国医药工业企业名单", "https://finance.sina.com.cn/wm/2026-07-12/doc-inihsisv4265170.shtml"],
  caac: ["中国民航局 · 运输航空公司名录", "https://www.caac.gov.cn/PHONE/GYMH/MHGK/HKGS/index.html"],
  hotelGroup: ["酒店集团及总部城市名录", "https://www.chinabaogao.com/jingzheng/202605/795019.html"],
  sasac: ["国务院国资委 · 央企名录", "https://wap.sasac.gov.cn/n2588045/n27271785/n27271792/c14159097/content.html"],
  hurun: ["胡润研究院 · 2026 全球独角兽榜", "https://www.hurun.net/zh-CN/Info/Detail?num=E9GMNPY37G4Q"],
  pang: ["新京报 · 2025 年 1 月员工概数", "https://www.bjnews.com.cn/detail/1770811705129988.html"],
  hema: ["盒马总部人数 · 历史案例", "https://mba.huel.edu.cn/up/anli/%E8%BF%90%E8%90%A5%E7%AE%A1%E7%90%86/%E4%B8%BA%E4%BC%A0%E7%BB%9F%E9%9B%B6%E5%94%AE%E6%8F%92%E4%B8%8A%E9%9A%90%E5%BD%A2%E7%9A%84%E7%BF%85%E8%86%80%EF%BC%9A%E7%9B%92%E9%A9%AC%E9%B2%9C%E7%94%9F%E7%9A%84%E6%9C%8D%E5%8A%A1%E5%88%9B%E6%96%B0.pdf#page=10"],
  huawei: ["华为 2025 年报 · 研发员工", "https://www.huawei.com/cn/annual-report/2025"],
  crec: ["中国中铁 · 主要控股子公司", "https://www.crec.cn/web/articleFileDir/2026-04/16/bf483b4bc3524bfcbfcabe3c52b9f588.pdf#page=50"],
  crcc: ["中国铁建 · 2025 年报", "https://static.cninfo.com.cn/finalpage/2026-03-31/1225052234.PDF#page=319"],
  cscec: ["中国建筑 · 2025 年报", "https://www.cscec.com/tzzgxnew/dqbg_new/202604/P020260417798519591498.pdf#page=298"],
  rail: ["国铁集团 · 下属企业", "https://static.sse.com.cn/disclosure/bond/announcement/corporate/c/new/2025-06-18/127996_20250618_X8D0.pdf#page=16"],
  bjSchool: ["北京市政府 · 外籍人员子女学校", "https://english.beijing.gov.cn/livinginbeijing/educationforchildren/202301/t20230109_2894526.html"],
  shSchool: ["上海市教委 · 外籍人员子女学校名录", "https://edu.sh.gov.cn/UserFiles/File/wjznzw.pdf#page=26"],
  gzSchool: ["广州市教育局 · 学校名单", "https://jyj.gz.gov.cn/yw/tzgg/content/post_10161199.html"],
  hkSchool: ["香港教育局 · 学校资料", "https://data.gov.hk/en-data/dataset/hk-edb-schinfo-school-location-and-information/resource/90c993fd-18f0-49f6-8ae3-9ac6e7dc807d"],
  szSchool: ["深圳市政府 · 国际学校", "https://www.sz.gov.cn/en_szgov/life/education/international/"],
  basis: ["贝赛思 · 中国校区", "https://www.basischina.com/"],
  wellington: ["惠灵顿教育集团 · 成员学校", "https://www.wellingtoncollege.cn/zh_cn/our-family-of-schools/"],
  dulwich: ["德威国际学校", "https://www.dulwich.org/zh/dulwich-life/2026-ib-results-from-dulwich-college-international"],
  shfia: ["上海市外商投资协会 · 外商投资企业名单", "https://www.shfia.cn/uploads/20260121/429e5c01e92bcc963e8b8dd472786349.pdf#page=22"],
  szse: ["深交所上市公司名录", "https://www.szse.cn/market/product/stock/list/index.html"],
  fortune: ["2026《财富》中国500强", "https://caifuzhongwen.com/fortune500/rankings/china500/2026/"],
  isc: ["中国互联网协会 · 2025 企业名录", "https://www.isc.org.cn/profile/2025/12/29/f531871d-ded7-4502-bb26-6d829f12707a.pdf"],
  bj2: ["北京 · 2026 年第二批专精特新中小企业", "https://jxj.beijing.gov.cn/jxdt/tzgg/202612/t20261211_4983521.html"],
  bj3: ["北京 · 2025 年第三季度专精特新中小企业", "https://jxj.beijing.gov.cn/jxdt/tzgg/202512/t20251224_4360756.html"],
  sh4: ["上海 · 2025 年第四批专精特新中小企业", "https://www.sheitc.sh.gov.cn/cyfz/20260310/d03138b7ab2a4a168aa263955ec28326.html"],
  sh1: ["上海 · 2025 年第一批专精特新中小企业", "https://sheitc.sh.gov.cn/cyfz/20250701/0fea05d08e6a45d89a358ff7d4d1c4f5.html"],
  gd: ["广东 · 2025 年专精特新中小企业", "https://www.heyuan.gov.cn/hysgxj/gkmlpt/content/0/691/post_691055.html"],
}

const records = new Map<string, Entry>((imported as Entry[]).filter(eligible).map(row => [row.id, row]))
const additions: Record<string, Eligibility & Partial<Pick<CompanyListItem, "registeredName" | "englishName" | "aliases">>> = existing

export const directoryIds = [
  ...curatedCompanyFacts.map(c => c.id).filter(id => eligible(additions[id] ?? {})),
  ...records.keys(),
]

export function directorySource(id: string): [string, string] | null {
  const record = records.get(id)
  const info = record ?? additions[id]
  if (info?.stock) {
    const exchange = info.stock.startsWith("6") ? "SH" : info.stock.startsWith("9") ? "BJ" : "SZ"
    return ["东方财富 · 公司概况与雇员人数", "https://emweb.eastmoney.com/PC_HSF10/CompanySurvey/Index?code=" + exchange + info.stock + "&type=web"]
  }
  if (info?.countSource) return sources[info.countSource]
  if (!record) return null
  if (record.website && (record.origin === "official" || record.origin === "chinaBrand" || record.origin === "techMarket")) {
    return ["官网资料", record.website] as const
  }
  return sources[record.origin]
}

export function directoryProfile(id: string): CompanyListItem | null {
  const record = records.get(id)
  if (!record) {
    const brand = getCuratedCompany(id)
    const facts = additions[id]
    if (!brand || !facts || !eligible(facts)) return null
    return { ...brand, registeredName: facts.registeredName ?? brand.registeredName,
      englishName: facts.englishName ?? brand.englishName, aliases: directoryTerms(facts), size: publicSize(facts) }
  }
  const { name, city, registeredName, englishName, industry, district } = record
  const date = ["szse", "fortune", "isc", "bj2", "bj3", "sh4", "sh1", "gd"].includes(record.origin) ? "2026-12-12" : "2026-12-13"
  return {
    id, name, city, industry, registeredName: registeredName ?? null, shortName: name, englishName: englishName ?? null,
    aliases: directoryTerms(record), size: publicSize(record), financingStage: null, website: record.website ?? null, logoUrl: record.logoUrl ?? null,
    description: record.description ?? (district ? city + " · " + district : null),
    reviewStatus: "reviewable", claimedStatus: "unclaimed", verifiedIdentityCount: 0,
    source: "import", businessStatus: null, foundedDate: null, unifiedSocialCreditCode: null,
    registeredAddress: null, legalRepresentative: null, createdAt: date, updatedAt: record.description ? "2026-12-13" : date,
    reviewCount: 0, directionScore: 0, recommendationRate: 0,
  }
}

let snapshot: CompanyListItem[] | undefined

// Local fallback only. A configured database always owns visibility and moderation.
export function previewDirectory() {
  return snapshot ??= directoryIds.map(id => directoryProfile(id)!)
}

const keys = new WeakMap<CompanyListItem, { names: string[], location: string }>()
const normalize = (s: string) => s.normalize("NFKC").toLowerCase().replace(/[\s·•,.，。()_-]+/g, "")
const compare = new Intl.Collator("zh-CN", { numeric: true }).compare

function searchable(row: CompanyListItem) {
  let index = keys.get(row)
  if (!index) {
    const names = [row.name, row.shortName, row.registeredName, row.englishName, ...(row.aliases ?? [])]
    index = {
      names: [...new Set(names.filter((s): s is string => !!s).map(normalize))],
      location: normalize([row.city, row.industry, records.get(row.id)?.district, row.source === "import" ? row.description : ""].join("|")),
    }
    keys.set(row, index)
  }
  return index
}

function relevance(row: CompanyListItem, q: string, words: string[]) {
  if (!q) return 0
  const { names, location } = searchable(row)
  if (names[0] === q) return 0
  if (names.includes(q)) return 1
  if (names.some(s => s.startsWith(q))) return 2
  if (names.some(s => s.includes(q))) return 3
  if (location.includes(q)) return 4
  if (words.length > 1 && words.every(w => location.includes(w) || names.some(s => s.includes(w)))) return 5
  return -1
}

export function selectDirectory(rows: CompanyListItem[], params: URLSearchParams) {
  const raw = params.get("q")?.trim() ?? ""
  const q = normalize(raw)
  const words = [...new Set(raw.split(/\s+/).map(normalize).filter(Boolean))].slice(0, 8)
  const city = params.get("city"), industry = params.get("industry"), sort = params.get("sort")
  const directory = params.get("view") === "directory"
  const limit = directory ? 20 : 50
  const page = directory ? Math.min(100000, Math.max(1, Math.floor(Number(params.get("page")) || 1))) : 1
  const matches = []
  const cities = new Set<string>()
  let rated = 0
  for (const row of rows) {
    if (directory) cities.add(row.city)
    if ((city && city !== row.city) || (industry && industry !== row.industry)) continue
    if (params.get("rated") === "1" && !row.reviewCount) continue
    const rank = relevance(row, q, words)
    if (rank === -1 || (raw && !q)) continue
    if (row.reviewCount) rated++
    matches.push({ row, rank })
  }
  if ((directory && sort && sort !== "default") || q) matches.sort((a,b) => {
    if (a.rank !== b.rank) return a.rank - b.rank
    const x = a.row, y = b.row
    if (sort === "score" && x.directionScore !== y.directionScore) return (y.directionScore ?? 0) - (x.directionScore ?? 0)
    if (sort === "reviews" && x.reviewCount !== y.reviewCount) return (y.reviewCount ?? 0) - (x.reviewCount ?? 0)
    if (sort === "recent" && x.createdAt !== y.createdAt) return y.createdAt.localeCompare(x.createdAt)
    if (sort === "recent") return compare(x.name, y.name) || x.id.localeCompare(y.id)
    // Category aliases can match hundreds of schools or employers equally.
    // Show the most identifiable cards first, without displacing exact names.
    if (q && a.rank === 1 && (!sort || sort === "default")) {
      const byLogo = Number(Boolean(y.logoUrl)) - Number(Boolean(x.logoUrl))
      if (byLogo) return byLogo
      const byInfo = Number(Boolean(y.description)) - Number(Boolean(x.description))
      if (byInfo) return byInfo
    }
    if (q) return x.name.length - y.name.length || compare(x.name, y.name) || x.id.localeCompare(y.id)
    return 0
  })
  return {
    companies: matches.slice((page - 1) * limit, page * limit).map(m => m.row),
    total: matches.length, rated, page, pages: Math.ceil(matches.length / limit),
    cities: [...cities].sort(compare),
  }
}
