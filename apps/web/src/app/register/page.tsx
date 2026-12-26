"use client"

import { Suspense, useEffect, useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { Loader2, Mail } from "lucide-react"
import { WebButton } from "@/components/ui/web-button"
import { WebSurface } from "@/components/ui/web-surface"
import { useAuth } from "@/lib/auth-context"
import { getSafeNextPath, withNext } from "@/lib/navigation"

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export default function RegisterPage() {
  return <Suspense fallback={<p role="status" className="p-6 text-center">正在加载注册页…</p>}><RegisterForm /></Suspense>
}

function RegisterForm() {
  const { register, user } = useAuth()
  const router = useRouter()
  const searchParams = useSearchParams()
  const nextPath = getSafeNextPath(searchParams.get("next"), "/me")
  const loginPath = withNext("/login", nextPath)
  const [email, setEmail] = useState("")
  const [verificationCode, setVerificationCode] = useState("")
  const [password, setPassword] = useState("")
  const [confirmation, setConfirmation] = useState("")
  const [inviteCode, setInviteCode] = useState(() => searchParams.get("invite")?.toUpperCase() ?? "")
  const [config, setConfig] = useState<{ inviteRequired: boolean; emailDeliveryAvailable?: boolean } | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const [sending, setSending] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [cooldown, setCooldown] = useState(0)

  useEffect(() => { if (user) router.replace(nextPath) }, [user, router, nextPath])
  useEffect(() => {
    const controller = new AbortController()
    const timeout = setTimeout(() => {
      controller.abort()
      setError("加载注册信息超时，请重试。")
    }, 15_000)
    fetch("/api/config/register", { signal: controller.signal, cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error()
        const result = await response.json()
        if (typeof result.inviteRequired !== "boolean") throw new Error()
        if (!controller.signal.aborted) setConfig(result)
      })
      .catch(() => { if (!controller.signal.aborted) setError("暂时无法加载注册信息，请重试。") })
      .finally(() => clearTimeout(timeout))
    return () => {
      clearTimeout(timeout)
      controller.abort()
    }
  }, [attempt])
  useEffect(() => {
    if (!cooldown) return
    const timer = setTimeout(() => setCooldown((seconds) => Math.max(0, seconds - 1)), 1000)
    return () => clearTimeout(timer)
  }, [cooldown])

  function validEmailAndInvite() {
    if (!EMAIL_RE.test(email.trim()) || email.trim().length > 254) { setError("请输入有效邮箱"); return false }
    if (config?.inviteRequired && !inviteCode.trim()) { setError("请输入邀请码"); return false }
    return true
  }

  async function sendCode() {
    if (!config || config.emailDeliveryAvailable === false || cooldown || sending || submitting) return
    setError("")
    setNotice("")
    if (!validEmailAndInvite()) return
    setSending(true)
    try {
      const response = await fetch("/api/auth/register-code", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim().toLowerCase(), inviteCode: inviteCode.trim() || undefined }),
      })
      const result = await response.json()
      if (!response.ok) {
        if (response.status === 429) setCooldown(Math.min(3600, Math.max(1, Number(response.headers.get("Retry-After")) || 60)))
        throw new Error(result.error ?? "验证码发送失败，请稍后重试")
      }
      setCooldown(60)
      setNotice("验证码已发送，请查看邮箱")
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "网络异常，请稍后重试")
    } finally { setSending(false) }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (!config || config.emailDeliveryAvailable === false || sending || submitting) return
    setError("")
    if (!validEmailAndInvite()) return
    if (!/^\d{6}$/.test(verificationCode)) { setError("请输入 6 位邮箱验证码"); return }
    if (password.length < 8 || password.length > 128) { setError("密码需要 8–128 位字符"); return }
    if (confirmation !== password) { setError("两次密码输入不一致"); return }
    setSubmitting(true)
    const result = await register({ email: email.trim().toLowerCase(), verificationCode, password, inviteCode: inviteCode.trim() || undefined })
    setSubmitting(false)
    if (result.error) setError(result.error)
    else router.replace(nextPath)
  }

  if (user) return null
  const inputClass = "mt-1.5 min-h-11 w-full rounded-xl border border-input bg-card px-3 py-2 text-base font-normal outline-none focus-visible:ring-2 focus-visible:ring-ring"
  const unavailable = config?.emailDeliveryAvailable === false
  const retry = () => {
    setError("")
    setConfig(null)
    setAttempt(count => count + 1)
  }

  return (
    <section className="mx-auto flex min-h-[80vh] w-full max-w-form items-center px-4 py-5 sm:py-10">
      <WebSurface variant="elevated" className="w-full min-w-0 rounded-3xl px-4 py-5 sm:p-8">
        <div className="flex items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-muted"><Mail className="size-5" aria-hidden /></span>
          <h1 className="text-xl font-semibold">注册在场</h1>
        </div>
        {(!config || unavailable) && <div className="mt-5 text-sm leading-6">
          {error ? <p role="alert">{error}</p> : <p role="status">{unavailable ? "邮箱验证暂不可用，请稍后再试。" : "正在确认注册方式…"}</p>}
          {(unavailable || error) && (
            <div className="mt-4 grid grid-cols-2 gap-2">
              <WebButton asChild className="rounded-full"><Link href={loginPath}>已有账号登录</Link></WebButton>
              <WebButton type="button" className="rounded-full" variant="secondary" onClick={retry}>重新检查</WebButton>
            </div>
          )}
        </div>}
        {config && !unavailable && <p className="mt-3 text-sm text-muted-foreground">
          {config.inviteRequired ? "请输入邮箱和邀请码，再获取验证码。" : "使用邮箱验证码创建账号。"}
          {nextPath !== "/" && nextPath !== "/me" && "注册后将返回刚才的页面。"}
        </p>}
        {config && <form onSubmit={submit} className="mt-4" noValidate>
          <fieldset
            disabled={unavailable || submitting}
            className={unavailable ? "min-w-0 space-y-3 border-t border-border pt-4 text-muted-foreground" : "min-w-0 space-y-3"}
          >
            <label className="block text-sm font-medium">
              邮箱
              <input type="email" autoComplete="email" autoCapitalize="none" spellCheck={false} maxLength={254} value={email} disabled={sending || submitting}
                onChange={(event) => { setEmail(event.target.value); setVerificationCode(""); setNotice("") }}
                placeholder="name@example.com" className={inputClass} />
            </label>
            {config.inviteRequired && !unavailable ? <label className="block text-sm font-medium">
              邀请码
              <input value={inviteCode} disabled={sending || submitting} onChange={(event) => setInviteCode(event.target.value.toUpperCase())}
                maxLength={8} autoCapitalize="characters" spellCheck={false} className={inputClass} />
            </label> : null}
            <div className="text-sm font-medium">
              <label htmlFor="registration-code">邮箱验证码</label>
              <div className="mt-1.5 flex min-w-0 items-center gap-2">
                <input id="registration-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={verificationCode}
                  onChange={(event) => setVerificationCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
                  placeholder="6 位数字" className={inputClass + " mt-0! min-w-0 flex-1 tabular-nums"} />
                <WebButton type="button" variant="secondary" onClick={() => void sendCode()}
                  disabled={unavailable || sending || submitting || cooldown > 0}>
                  {sending ? "发送中…" : cooldown ? cooldown + " 秒后重发" : "获取验证码"}
                </WebButton>
              </div>
            </div>
            {notice ? <p role="status" className="text-sm text-primary-deep">{notice}</p> : null}
            {!unavailable && <>
              <label className="block text-sm font-medium">
                密码
                <input type="password" autoComplete="new-password" minLength={8} maxLength={128} value={password}
                  onChange={(event) => setPassword(event.target.value)} placeholder="8–128 位字符" className={inputClass} />
              </label>
              <label className="block text-sm font-medium">
                确认密码
                <input type="password" autoComplete="new-password" maxLength={128} value={confirmation}
                  onChange={(event) => setConfirmation(event.target.value)} className={inputClass} />
              </label>
              {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
              <p className="text-xs leading-6 text-muted-foreground">
                注册即表示同意<Link href="/legal/terms" className="underline">用户协议</Link>和<Link href="/legal/privacy" className="underline">隐私政策</Link>。你的身份信息不会向公司方公开。
              </p>
            </>}
            <WebButton type="submit" variant={unavailable ? "secondary" : "primary"} disabled={unavailable || submitting || sending} className="w-full rounded-full">
              {submitting ? <><Loader2 className="size-4 animate-spin" aria-hidden="true" />注册中…</> : "注册"}
            </WebButton>
          </fieldset>
        </form>}
        {config && !unavailable && <p className="mt-2 text-center text-sm text-muted-foreground">已有账号？<Link href={loginPath} className="inline-flex min-h-11 min-w-11 items-center justify-center font-semibold text-primary-deep hover:underline">登录</Link></p>}
      </WebSurface>
    </section>
  )
}
