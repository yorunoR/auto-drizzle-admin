import {
  bigint,
  boolean,
  date,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  serial,
  smallint,
  text,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

export const role = pgEnum("role", ["admin", "editor", "viewer"]);

export const users = pgTable("users", {
  id: serial().primaryKey(),
  email: varchar({ length: 255 }).notNull(),
  bio: text(),
  age: integer(),
  isActive: boolean(),
  createdAt: timestamp(),
  metadata: jsonb(),
  role: role(),
  externalId: uuid(),
  // date() は既定が string モード、mode: "date" で Date になる。
  birthday: date({ mode: "string" }),
  birthdayDate: date({ mode: "date" }),
  // bigint の number モード。
  views: bigint({ mode: "number" }),
  score: smallint(),
  // identity 列。generated ではなく generatedIdentity が入る。
  seq: integer().generatedByDefaultAsIdentity(),
});

/** identity を主キーにしたテーブル (自動採番とみなされるべき)。 */
export const identityPk = pgTable("identity_pk", {
  id: integer().generatedAlwaysAsIdentity().primaryKey(),
  name: text(),
});

export const posts = pgTable("posts", {
  id: serial().primaryKey(),
  authorId: integer()
    .notNull()
    .references(() => users.id),
  title: varchar({ length: 200 }).notNull(),
});

/** 主キーなし: 登録時に拒否されるべき。 */
export const noPk = pgTable("no_pk", {
  name: text().notNull(),
});

/** 複合主キー: 登録時に拒否されるべき。 */
export const composite = pgTable(
  "composite",
  {
    a: integer().notNull(),
    b: text().notNull(),
  },
  (t) => [primaryKey({ columns: [t.a, t.b] })],
);
