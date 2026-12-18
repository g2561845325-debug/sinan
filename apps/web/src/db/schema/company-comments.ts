import { sql } from "drizzle-orm"
import { boolean, primaryKey, check, foreignKey, index, pgTable, text, timestamp, unique, uuid } from "drizzle-orm/pg-core"
import { anonymousProfiles } from "./anonymous-profiles"
import { companies } from "./companies"
import { users } from "./users"

export const companyComments = pgTable("company_comments", {
  id: uuid("id").defaultRandom().primaryKey(),
  companyId: uuid("company_id").references(() => companies.id),
  parentId: uuid("parent_id"),
  authorUserId: uuid("author_user_id").references(() => users.id),
  profileId: uuid("profile_id").references(() => anonymousProfiles.id),
  topic: text("topic").default("工作日常").notNull(),
  prompt: boolean("prompt").default(false).notNull(),
  content: text("content").notNull(),
  status: text("status", { enum: ["pending", "visible", "rejected"] }).notNull().default("pending"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  reviewedBy: uuid("reviewed_by").references(() => users.id),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
}, table => [
  foreignKey({ name: "company_comments_parent_id_fkey", columns: [table.parentId], foreignColumns: [table.id] }),
  index("community_timeline").on(table.parentId, table.createdAt.desc(), table.id.desc()).where(sql`${table.deletedAt} is null`),
  unique("company_comments_scope").on(table.companyId, table.id),
  foreignKey({ name: "company_comments_thread", columns: [table.companyId, table.parentId],
    foreignColumns: [table.companyId, table.id] }),
  check("company_comments_status", sql`${table.status} in ('pending','visible','rejected')`),
  check("company_comments_length", sql`char_length(trim(${table.content})) between 1 and 1200`),
  index("company_comments_feed").on(table.companyId, table.parentId, table.createdAt, table.id)
    .where(sql`${table.deletedAt} is null`),
  index("company_comments_queue").on(table.createdAt).where(sql`${table.status} = 'pending' and ${table.deletedAt} is null`),
])

export const communityReactions = pgTable("community_reactions", {
  postId: uuid("post_id").notNull().references(() => companyComments.id, { onDelete: "cascade" }),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  kind: text("kind", { enum: ["like", "save"] }).notNull(),
}, t => [
  primaryKey({ columns: [t.postId, t.userId, t.kind] }),
  index("community_saved").on(t.userId, t.kind, t.postId),
])
