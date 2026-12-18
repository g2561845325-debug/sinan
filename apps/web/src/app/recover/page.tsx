import { notFound } from "next/navigation"
import { emailRecoveryEnabled } from "@/lib/server/email-recovery"
import { RecoveryForm } from "./recovery-form"

export const metadata = { title: "找回密码 | 在场" }
export const dynamic = "force-dynamic"

export default function RecoverPage() {
  if (!emailRecoveryEnabled()) notFound()
  return <RecoveryForm />
}
