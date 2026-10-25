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
        <img src={source} alt="" className="size-full object-contain p-1.5" onError={() => setFailedSource(source)} />
      ) : name.slice(0, 1)}
    </span>
  )
}
