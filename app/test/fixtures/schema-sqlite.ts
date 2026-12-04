import { integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const users = sqliteTable("users", {
  id: integer().primaryKey({ autoIncrement: true }),
  email: text().notNull().unique(),
  name: text(),
  role: text({ enum: ["admin", "editor", "viewer"] })
    .notNull()
    .default("viewer"),
  isActive: integer({ mode: "boolean" }).notNull().default(true),
  createdAt: integer({ mode: "timestamp" }).notNull(),
  metadata: text({ mode: "json" }),
});

export const posts = sqliteTable("posts", {
  id: integer().primaryKey({ autoIncrement: true }),
  authorId: integer()
    .notNull()
    .references(() => users.id),
  title: text().notNull(),
  // DB の列名がプロパティ名と違うケース。
  body: text("post_body"),
});

export const tags = sqliteTable("tags", {
  id: integer().primaryKey({ autoIncrement: true }),
  name: text().notNull().unique(),
});

/** 文字列の主キー。password widget の制約テストに使う。 */
export const slugged = sqliteTable("slugged", {
  code: text().primaryKey(),
  value: text(),
});

/** 主キーなし: 登録時に拒否されるべき。 */
export const noPk = sqliteTable("no_pk", {
  name: text().notNull(),
});

/** 複合主キー: 登録時に拒否されるべき。 */
export const composite = sqliteTable(
  "composite",
  {
    a: integer().notNull(),
    b: text().notNull(),
  },
  (t) => [primaryKey({ columns: [t.a, t.b] })],
);
