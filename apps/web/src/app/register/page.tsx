import { AuthForm } from "@/components/identity/auth-form"
import { isInviteRequired } from "@/lib/server/invites"

export const metadata = { title: "注册 | 在场" }

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ next?: string; invite?: string }> }) {
  const { next, invite } = await searchParams
  return <AuthForm action="register" next={typeof next === "string" ? next : undefined}
    inviteRequired={isInviteRequired()} invite={typeof invite === "string" ? invite : ""} />
}
