import { emailRecoveryEnabled } from "@/lib/server/email-recovery"
import { AuthForm } from "@/components/identity/auth-form"

export const metadata = { title: "登录 | 在场" }

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams
  return <AuthForm action="login" recovery={emailRecoveryEnabled()} next={typeof next === "string" ? next : undefined} />
}
