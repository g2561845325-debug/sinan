export const companySlugs: Record<string, string> = {
  字节跳动: "bytedance",
  腾讯: "tencent",
  阿里巴巴: "alibaba",
  美团: "meituan",
  小红书: "xiaohongshu",
  招商银行: "cmb",
  平安集团: "ping-an",
  中信证券: "citic-securities",
  蚂蚁集团: "ant-group",
  东方财富: "east-money",
}

export function reportSlug(name: string) {
  return Object.hasOwn(companySlugs, name) ? companySlugs[name] : null
}
