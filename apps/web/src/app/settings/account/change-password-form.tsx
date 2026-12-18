"use client"

import { useState, type FormEvent } from "react"
import { Loader2 } from "lucide-react"
import { WebButton } from "@/components/ui/web-button"
import { Input } from "@/components/ui/input"
import { maxPasswordLength } from "@/lib/credentials"
import { notifySessionChange } from "@/lib/auth-context"

export function ChangePasswordForm() {
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const values = new FormData(event.currentTarget)
    if (values.get("newPassword") !== values.get("confirm")) return setError("两次密码输入不一致")
    setError("")
    setBusy(true)
    try {
      const response = await fetch("/api/auth/password", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword: values.get("currentPassword"), newPassword: values.get("newPassword") }),
      })
      if (!response.ok) {
        const result = await response.json()
        setError(response.status === 429 ? "尝试次数过多，请稍后再试" : result.error)
        return
      }
      notifySessionChange()
      window.location.replace("/login?next=%2Fme")
    } catch {
      setError("网络异常，请稍后再试")
    } finally {
      setBusy(false)
    }
  }

  return <form onSubmit={submit} className="space-y-4">
    <h2 className="text-xl font-semibold">修改密码</h2>
    <p className="text-sm text-muted-foreground">新密码至少 8 位字符。修改成功后，所有设备都需要重新登录。</p>
    {([["currentPassword", "当前密码"], ["newPassword", "新密码"], ["confirm", "确认新密码"]] as const).map(([field, label]) =>
      <label key={field} htmlFor={field} className="block space-y-2 text-sm font-medium">
        <span>{label}</span>
        <Input required id={field} name={field} type="password" minLength={8} maxLength={maxPasswordLength}
          autoComplete={field === "currentPassword" ? "current-password" : "new-password"} />
      </label>
    )}
    {error && <p role="alert" className="text-sm text-destructive-bright">{error}</p>}
    <WebButton disabled={busy}>{busy && <Loader2 className="size-4 animate-spin" />}修改并重新登录</WebButton>
  </form>
}
