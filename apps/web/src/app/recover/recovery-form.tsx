"use client"

import Link from "next/link"
import { useState, type FormEvent } from "react"
import { Input } from "@/components/ui/input"
import { WebButton } from "@/components/ui/web-button"
import { maxPasswordLength } from "@/lib/credentials"
import { notifySessionChange } from "@/lib/auth-context"

export function RecoveryForm() {
  const [step, setStep] = useState<"request" | "reset" | "done">("request")
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    if (fields.get("newPassword") !== fields.get("confirm")) return setError("两次密码输入不一致")
    setError("")
    setBusy(true)
    try {
      const response = await fetch("/api/auth/recover", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: step, email: fields.get("email"), code: fields.get("code"), newPassword: fields.get("newPassword"),
        }),
      })
      if (!response.ok) {
        setError(response.status === 429 ? "操作频繁，请稍后再试" : (await response.json()).error)
        return
      }
      if (step === "reset") notifySessionChange()
      setStep(step === "request" ? "reset" : "done")
    } catch {
      setError("网络异常，请稍后再试")
    } finally {
      setBusy(false)
    }
  }

  return <section className="grid min-h-[calc(100svh-10rem)] place-items-center bg-muted/60 px-4 py-8">
    <div className="w-full max-w-card space-y-5 rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-9">
      <h1 className="text-2xl font-bold">{step === "done" ? "密码已更新" : "找回密码"}</h1>
      <p role="status" className="text-sm leading-6 text-muted-foreground">
        {step === "request" ? "输入注册时使用的邮箱，我们会向该邮箱发送一次性重置码。" :
          step === "reset" ? "如果该邮箱已注册，请查收邮件并在 15 分钟内填写最新重置码。" :
            "所有设备上的旧会话已失效，请使用新密码登录。"}
      </p>
      {step !== "done" && <form onSubmit={submit} className="space-y-4">
        <label className="block text-sm font-semibold">邮箱
          <Input className="mt-2" type="email" name="email" autoComplete="username" maxLength={254} required readOnly={step === "reset"} />
        </label>
        {step === "reset" && <>
          <label className="block text-sm font-semibold">邮件重置码
            <Input className="mt-2" name="code" autoComplete="one-time-code" placeholder="粘贴邮件中的 32 位重置码" required />
          </label>
          {(["newPassword", "confirm"] as const).map(field => <label key={field} className="block text-sm font-semibold">
            {field === "newPassword" ? "新密码" : "确认新密码"}
            <Input className="mt-2" name={field} type="password" autoComplete="new-password" minLength={8}
              maxLength={maxPasswordLength} required placeholder="至少 8 位字符" />
          </label>)}
        </>}
        {error && <p role="alert" className="text-sm text-destructive-bright">{error}</p>}
        <WebButton className="w-full" type="submit" disabled={busy}>{step === "request" ? "发送重置码" : "重置密码"}</WebButton>
        {step === "reset" && <button type="button" disabled={busy} className="min-h-11 text-sm font-medium text-primary-deep hover:underline"
          onClick={() => { setStep("request"); setError("") }}>重新申请</button>}
      </form>}
      <Link href="/login" className="inline-flex min-h-11 items-center text-sm font-semibold text-primary-deep hover:underline">返回登录</Link>
    </div>
  </section>
}
