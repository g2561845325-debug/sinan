"use client"

import { useEffect, useState, type FormEvent } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Eye, EyeOff, Loader2, ShieldCheck } from "lucide-react"
import { WebButton } from "@/components/ui/web-button"
import { useAuth } from "@/lib/auth-context"
import { credentialError, maxPasswordLength } from "@/lib/credentials"
import { getSafeNextPath, withNext } from "@/lib/navigation"

type Field = "email" | "phone" | "password" | "confirm" | "invite"
type Props = { action: "login" | "register"; next?: string; inviteRequired?: boolean; invite?: string; recovery?: boolean }

export function AuthForm({ action, next, inviteRequired, invite = "", recovery }: Props) {
  const signup = action === "register"
  const { login, register, user, loading } = useAuth()
  const router = useRouter()
  const nextPath = getSafeNextPath(next)
  const [mode, setMode] = useState<"email" | "phone">("email")
  const [values, setValues] = useState({ email: "", phone: "", password: "", confirm: "", invite: invite.toUpperCase() })
  const [touched, setTouched] = useState<Partial<Record<Field, boolean>>>({})
  const [visible, setVisible] = useState(false)
  const [error, setError] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const showInvite = signup && (inviteRequired || Boolean(invite))
  const fields: Field[] = [mode, "password"]
  if (signup) fields.push("confirm")
  if (showInvite) fields.push("invite")

  useEffect(() => {
    if (user) router.replace(nextPath)
  }, [user, router, nextPath])

  function validate(field: Field) {
    if (field === "invite") return inviteRequired && !values.invite.trim() ? "请输入邀请码" : ""
    if (field === "confirm") return !values.confirm ? "请再次输入密码" : values.confirm !== values.password ? "两次密码输入不一致" : ""
    return credentialError(field, values[field])
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (loading || submitting || user) return
    setError("")
    setTouched(Object.fromEntries(fields.map(field => [field, true])))
    const first = fields.find(validate)
    if (first) {
      event.currentTarget.querySelector<HTMLInputElement>("#auth-" + first)?.focus()
      return
    }
    setSubmitting(true)
    const credentials = { [mode]: values[mode].trim(), password: values.password }
    const result = signup
      ? await register({ ...credentials, inviteCode: values.invite.trim() || undefined })
      : await login(credentials)
    if (result.error) {
      setError(result.error)
      setSubmitting(false)
    }
  }

  const labels = { email: "邮箱", phone: "手机号", password: "密码", confirm: "确认密码", invite: "邀请码" }
  const placeholders = {
    email: "name@example.com", phone: "11 位中国大陆手机号", password: signup ? "至少 8 位字符" : "请输入密码",
    confirm: "再次输入密码", invite: "输入朋友分享的邀请码",
  }
  const Toggle = visible ? EyeOff : Eye
  const destination = signup ? "/login" : "/register"

  return (
    <section className="grid min-h-[calc(100svh-10rem)] place-items-center bg-muted/60 px-4 py-8 sm:py-14">
      <div className="w-full max-w-card rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-9">
        <h1 className="text-2xl font-bold">{signup ? "注册在场" : "登录在场"}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{signup ? "收藏心仪的公司，匿名分享工作体验。" : "欢迎回来，继续探索你的下一份工作。"}</p>
        <div className="mt-6 mb-5 grid grid-cols-2 gap-1 rounded-xl bg-muted p-1">
          {(["email", "phone"] as const).map(value => (
            <button key={value} type="button" disabled={submitting} aria-pressed={value === mode}
              onClick={() => { setMode(value); setError(""); setTouched({}) }}
              className="min-h-11 rounded-lg text-sm font-semibold text-muted-foreground transition-colors aria-pressed:bg-card aria-pressed:text-primary-deep aria-pressed:shadow-sm">
              {labels[value]}
            </button>
          ))}
        </div>
        <form noValidate onSubmit={submit} className="space-y-4">
          {fields.map(field => {
            const id = "auth-" + field
            const message = touched[field] && validate(field)
            const secret = field === "password" || field === "confirm"
            return <div key={field}>
              <label htmlFor={id} className="mb-2 block text-sm font-semibold">{labels[field]}</label>
              <div className="relative">
                <input id={id} name={field} autoComplete={secret ? signup ? "new-password" : "current-password" : field === "invite" ? "off" : "username"}
                  type={secret ? visible ? "text" : "password" : field === "phone" ? "tel" : field === "email" ? "email" : "text"}
                  required={field !== "invite" || inviteRequired} placeholder={placeholders[field]}
                  maxLength={secret ? maxPasswordLength : field === "invite" ? 64 : 254}
                  value={values[field]} aria-invalid={Boolean(message)} aria-describedby={message ? id + "-error" : undefined}
                  onBlur={() => setTouched(previous => ({ ...previous, [field]: true }))}
                  onChange={e => { setValues({ ...values, [field]: e.target.value }); setError("") }}
                  className="h-12 w-full rounded-lg border border-input bg-card px-3 pr-12 text-base outline-none focus-visible:ring-2 focus-visible:ring-primary/50 aria-invalid:border-destructive-bright sm:text-sm" />
                {field === "password" && <button type="button" className="absolute inset-y-0 right-0 grid w-12 place-items-center text-muted-foreground hover:text-foreground"
                  aria-label={visible ? "隐藏密码" : "显示密码"} onClick={() => setVisible(!visible)}><Toggle className="size-[18px]" /></button>}
              </div>
              {message && <p role="alert" id={id + "-error"} className="mt-1.5 text-sm text-destructive-bright">{message}</p>}
            </div>
          })}
          {recovery && mode === "email" && <div className="flex justify-end">
            <Link href="/recover" className="inline-flex min-h-10 items-center text-sm font-semibold text-primary-deep hover:underline">忘记密码？</Link>
          </div>}
          {error && <p role="alert" className="text-sm text-destructive-bright">{error}</p>}
          {signup && <p className="text-xs leading-5 text-muted-foreground">注册即表示同意<Link className="text-primary-deep underline" href="/legal/terms">《用户协议》</Link>，并已阅读<Link className="text-primary-deep underline" href="/legal/privacy">《隐私政策》</Link>。</p>}
          <WebButton type="submit" className="h-12 w-full text-base" disabled={submitting || loading || Boolean(user)}>
            {submitting && <Loader2 className="size-4 animate-spin" />}{signup ? "注册" : "登录"}
          </WebButton>
        </form>
        <p className="mt-5 text-center text-sm text-muted-foreground">{signup ? "已经有账号？" : "还没有账号？"}
          <Link href={next ? withNext(destination, nextPath) : destination} className="ml-1 font-semibold text-primary-deep hover:underline">{signup ? "登录" : "注册"}</Link>
        </p>
        <p className="mt-6 flex items-center justify-center gap-1.5 border-t border-border pt-5 text-xs text-muted-foreground">
          <ShieldCheck className="size-4 text-primary" />公开评价不会显示你的邮箱或手机号
        </p>
      </div>
    </section>
  )
}
