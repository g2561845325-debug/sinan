import { createHash, randomBytes } from "node:crypto"
import { and, eq, gt, isNull, lt, sql } from "drizzle-orm"

import { passwordResets } from "@/db/schema/account-access"
import { users } from "@/db/schema/users"
import { hashPassword } from "./auth"
import type { MailMessage } from "./mail"

export function emailRecoveryEnabled() {
  if (!process.env.DATABASE_URL) return false
  switch (process.env.MAIL_PROVIDER) {
    case "aliyun-direct-mail": return Boolean(process.env.ALIYUN_DM_ACCOUNT_NAME)
    case "resend": return Boolean(process.env.RESEND_API_KEY && process.env.MAIL_FROM_DOMAIN)
    default: return false
  }
}

function digest(email: string, code: string) {
  return createHash("sha256").update(email + "\0" + code).digest("hex")
}

export async function issueRecoveryCode(email: string, deliver: (message: MailMessage) => Promise<void>) {
  const { db } = await import("@/db/client")
  await db.delete(passwordResets).where(lt(passwordResets.expiresAt, sql`now()`))
  const [account] = await db.select({ userId: users.id, sessionVersion: users.sessionVersion })
    .from(users).where(and(eq(users.email, email), eq(users.status, "active"), isNull(users.deletedAt)))
  if (!account) return

  const code = randomBytes(16).toString("hex")
  const challenge = {
    ...account, digest: digest(email, code), expiresAt: new Date(Date.now() + 15 * 60_000),
  }
  await db.insert(passwordResets).values(challenge)
    .onConflictDoUpdate({ target: passwordResets.userId, set: challenge })
  try {
    await deliver({
      to: email, subject: "密码重置确认",
      text: ["您的密码重置码为", code, "", "15 分钟内有效，仅限本人使用。如非本人申请，请忽略此邮件。"].join("\n"),
    })
  } catch {
    await db.delete(passwordResets).where(and(
      eq(passwordResets.userId, account.userId), eq(passwordResets.digest, challenge.digest),
    ))
    throw new Error("Password recovery delivery failed")
  }
}

export async function resetPassword(email: string, code: string, newPassword: string) {
  const { db } = await import("@/db/client")
  const [user] = await db.select({ id: users.id }).from(users)
    .where(and(eq(users.email, email), eq(users.status, "active"), isNull(users.deletedAt)))
  if (!user) return false
  const matches = and(
    eq(passwordResets.userId, user.id), eq(passwordResets.digest, digest(email, code)),
    gt(passwordResets.expiresAt, sql`now()`),
  )
  // Avoid hashing an untrusted replacement password until a valid code is presented.
  const [valid] = await db.select({ id: passwordResets.userId }).from(passwordResets).where(matches)
  if (!valid) return false
  const passwordHash = await hashPassword(newPassword)
  return db.transaction(async tx => {
    // Only one concurrent request can consume the current code.
    const [used] = await tx.delete(passwordResets).where(matches).returning({
      version: passwordResets.sessionVersion,
    })
    if (!used) return false
    const [updated] = await tx.update(users).set({
      passwordHash, sessionVersion: sql`${users.sessionVersion} + 1`, updatedAt: new Date(),
    }).where(and(
      eq(users.id, user.id), eq(users.email, email), eq(users.sessionVersion, used.version),
      eq(users.status, "active"), isNull(users.deletedAt),
    )).returning({ id: users.id })
    return Boolean(updated)
  })
}
