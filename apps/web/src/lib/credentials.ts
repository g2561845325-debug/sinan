export const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
export const phonePattern = /^1[3-9]\d{9}$/
export const maxPasswordLength = 256

export function credentialError(field: "email" | "phone" | "password", value: string) {
  if (field === "email") {
    if (!value.trim()) return "请输入邮箱"
    if (value.trim().length > 254 || !emailPattern.test(value.trim())) return "请输入有效的邮箱地址"
  } else if (field === "phone") {
    if (!value.trim()) return "请输入手机号"
    if (!phonePattern.test(value.trim())) return "请输入 11 位中国大陆手机号"
  } else {
    if (!value) return "请输入密码"
    if (value.length < 8) return "密码至少 8 位字符"
    if (value.length > maxPasswordLength) return "密码不能超过 256 位字符"
  }
  return ""
}
