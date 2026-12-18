"use client"

import { useState } from "react"

const logosByHost: Record<string, string> = {
  "bytedance.com": "bytedance.svg",
  "tencent.com": "tencent.ico",
  "alibabagroup.com": "alibaba.svg",
  "meituan.com": "meituan.svg",
  "pddholdings.com": "pdd.ico",
  "jd.com": "jd.ico",
  "baidu.com": "baidu.svg",
  "mi.com": "xiaomi.svg",
  "huawei.com": "huawei.svg",
  "163.com": "netease.ico",
  "didiglobal.com": "didi.ico",
  "kuaishou.com": "kuaishou.svg",
  "xiaohongshu.com": "xiaohongshu.svg",
  "bilibili.com": "bilibili.svg",
  "group.trip.com": "trip.svg",
  "nio.com": "nio.ico",
  "lixiang.com": "liauto.ico",
  "xiaopeng.com": "xpeng.ico",
  "catl.com": "catl.ico",
  "dji.com": "dji.svg",
  "oppo.com": "oppo.svg",
  "vivo.com.cn": "vivo.svg",
  "byd.com": "byd.ico",
  "mindray.com": "mindray.ico",
  "lenovo.com": "lenovo.svg",
  "hikvision.com": "hikvision.ico",
  "sf-express.com": "sf.ico",
  "iflytek.com": "iflytek.ico",
  "wps.cn": "wps.ico",
  "horizon.auto": "horizon.ico",
  "sensetime.com": "sensetime.ico",
  "zte.com.cn": "zte.ico",
}

function resolveLogo(website?: string | null, logoUrl?: string | null) {
  if (logoUrl?.startsWith("/")) return logoUrl
  if (logoUrl?.startsWith("https://")) return logoUrl
  if (!website) return null

  try {
    const hostname = new URL(website).hostname.toLowerCase().replace(/^www\./, "")
    const filename = logosByHost[hostname]
    return filename ? `/company-logos/${filename}` : null
  } catch {
    return null
  }
}

// These official horizontal wordmarks start with a square emblem.
const horizontal = new Set(["crec", "cr1", "cscec"].map(id => "/company-logos/directory-" + id + ".png"))
function imageStyle(source: string) {
  const base = "size-full min-h-0 min-w-0 "
  // The two Shanghai programmes share a white dual wordmark.
  if (source === "/company-logos/directory-cats.png") return base + "bg-[#172f50] object-contain p-1"
  if (source === "/company-logos/directory-sifc.jpg") return base + "object-cover object-[8%_center] scale-[1.22] [clip-path:inset(0_17%_0_0)]"
  return base + (horizontal.has(source) ? "object-cover object-left p-1.5" : "object-contain p-1.5")
}

const tones = ["bg-emerald-50 text-emerald-800", "bg-sky-50 text-sky-800", "bg-indigo-50 text-indigo-800", "bg-amber-50 text-amber-900"]

function initials(name: string) {
  const core = name.replace(/^(北京|上海|广州|深圳|杭州|成都|南京|武汉|苏州|天津|香港|中国)市?/, "")
  const letters = Array.from(core.length >= 2 ? core : name).slice(0, 2).join("").toUpperCase()
  const tone = tones[Array.from(name).reduce((sum, c) => sum + c.charCodeAt(0), 0) % tones.length]
  return <span className={"grid size-full place-items-center text-[0.85em] " + tone}>{letters}</span>
}

export function CompanyLogo({
  name,
  website,
  logoUrl,
  large = false,
}: {
  name: string
  website?: string | null
  logoUrl?: string | null
  large?: boolean
}) {
  const source = resolveLogo(website, logoUrl)
  const [failedSource, setFailedSource] = useState<string | null>(null)

  return (
    <span className={`grid shrink-0 place-items-center overflow-hidden rounded-lg border border-border bg-white text-base font-semibold text-[#245d4b] ${large ? "size-14" : "size-11"}`} aria-hidden="true">
      {source && failedSource !== source ? (
        // Local brand assets also include .ico files; img handles both formats consistently.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={source} alt="" className={imageStyle(source)} onError={() => setFailedSource(source)} />
      ) : initials(name)}
    </span>
  )
}
