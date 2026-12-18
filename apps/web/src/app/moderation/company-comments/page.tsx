import Link from "next/link"
import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { and, asc, eq, isNull, ne, or } from "drizzle-orm"
import { alias } from "drizzle-orm/pg-core"
import { z } from "zod"
import { companies } from "@/db/schema/companies"
import { companyComments as posts } from "@/db/schema/company-comments"
import { requireModerator } from "@/lib/server/auth"
import { listedCompany } from "@/lib/server/directory/visibility"

async function decide(form: FormData) {
  "use server"
  const moderator = await requireModerator()
  const id = z.string().uuid().parse(form.get("id"))
  const status = z.enum(["visible", "rejected"]).parse(form.get("decision"))
  const { db } = await import("@/db/client")
  await db.update(posts).set({ status, reviewedBy: moderator.userId, reviewedAt: new Date() })
    .where(and(eq(posts.id, id), eq(posts.status, "pending"), isNull(posts.deletedAt), ne(posts.authorUserId, moderator.userId)))
  revalidatePath("/moderation/company-comments")
}

export default async function CommentQueue() {
  const moderator = await requireModerator().catch(() => null)
  if (!moderator) redirect("/")
  const { db } = await import("@/db/client")
  const root = alias(posts, "thread")
  const queue = await db.select({
    id: posts.id, companyId: posts.companyId, name: companies.name, content: posts.content,
    thread: root.content, date: posts.createdAt,
  }).from(posts).leftJoin(companies, eq(posts.companyId, companies.id))
    .leftJoin(root, eq(posts.parentId, root.id)).where(and(
      or(isNull(posts.companyId), and(listedCompany, eq(companies.reviewStatus, "reviewable"), isNull(companies.deletedAt))),
      eq(posts.status, "pending"), isNull(posts.deletedAt), ne(posts.authorUserId, moderator.userId),
      or(isNull(posts.parentId), and(eq(root.status, "visible"), isNull(root.deletedAt))),
    )).orderBy(asc(posts.createdAt), asc(posts.id)).limit(50)
  return <section className="mx-auto max-w-3xl px-4 py-8">
    <Link className="text-sm text-primary" href="/moderation/reviews">返回评价审核</Link>
    <h1 className="mt-3 text-2xl font-semibold">职场社区审核</h1>
    {!queue.length && <p className="mt-5 text-muted-foreground">暂无待处理的讨论。</p>}
    {queue.map(item => <article key={item.id} className="mt-5 rounded-xl border border-border p-5 [overflow-wrap:anywhere]">
      <Link className="font-semibold text-primary" href={item.companyId ? "/company/" + item.companyId + "/community" : "/community"}>{item.name || "全站社区"}</Link>
      <time className="ml-3 text-xs text-muted-foreground">{item.date.toLocaleString("zh-CN", { timeZone: "Asia/Shanghai" })}</time>
      {item.thread && <blockquote className="mt-3 rounded-lg bg-muted p-3 text-sm">{item.thread}</blockquote>}
      <p className="my-4 whitespace-pre-wrap">{item.content}</p>
      <form action={decide} className="flex gap-3 text-sm">
        <input type="hidden" name="id" value={item.id} />
        <button className="rounded-full bg-primary px-5 py-2 text-white" name="decision" value="visible">通过并公开</button>
        <button className="rounded-full border px-5 py-2" name="decision" value="rejected">不通过</button>
      </form>
    </article>)}
  </section>
}
