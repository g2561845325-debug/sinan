import { sql } from "drizzle-orm"
import { check, foreignKey, index, pgTable, text, timestamp, unique, uuid } from "drizzle-orm/pg-core"
import { anonymousProfiles } from "./anonymous-profiles"
import { companies } from "./companies"
import { users } from "./users"

export const companyComments = pgTable("company_comments", {
  id: uuid("id").defaultRandom().primaryKey(),
  companyId: uuid("company_id").notNull().references(() => companies.id),
  parentId: uuid("parent_id"),
  authorUserId: uuid("author_user_id").notNull().references(() => users.id),
  profileId: uuid("profile_id").notNull().references(() => anonymousProfiles.id),
  content: text("content").notNull(),
  status: text("status", { enum: ["pending", "visible", "rejected"] }).notNull().default("pending"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  reviewedBy: uuid("reviewed_by").references(() => users.id),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
}, table => [
  unique("company_comments_scope").on(table.companyId, table.id),
  foreignKey({ name: "company_comments_thread", columns: [table.companyId, table.parentId],
    foreignColumns: [table.companyId, table.id] }),
  check("company_comments_status", sql`${table.status} in ('pending','visible','rejected')`),
  check("company_comments_length", sql`char_length(trim(${table.content})) between 1 and 300`),
  index("company_comments_feed").on(table.companyId, table.parentId, table.createdAt, table.id)
    .where(sql`${table.deletedAt} is null`),
  index("company_comments_queue").on(table.createdAt).where(sql`${table.status} = 'pending' and ${table.deletedAt} is null`),
])
