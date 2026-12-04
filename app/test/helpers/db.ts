import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { introspectTable, type ModelMeta } from "../../src/introspect/index.js";
import { DDL_SQLITE } from "../fixtures/ddl-sqlite.js";
import * as schema from "../fixtures/schema-sqlite.js";

/** 各テストが使う、解決済みのモデルメタデータ。 */
export type FixtureMeta = {
  authors: ModelMeta;
  articles: ModelMeta;
  kv: ModelMeta;
};

export type SetupResult = {
  db: unknown;
  schema: typeof schema;
  meta: FixtureMeta;
  close(): void;
};

const at = (iso: string) => new Date(iso);

const AUTHORS = [
  {
    name: "alice",
    email: "alice@example.com",
    active: true,
    role: "admin",
    createdAt: at("2026-01-01T00:00:00Z"),
  },
  {
    name: "bob",
    email: "bob@example.com",
    active: true,
    role: "editor",
    createdAt: at("2026-02-01T00:00:00Z"),
  },
  {
    name: "carol",
    email: null,
    active: false,
    role: "viewer",
    createdAt: at("2026-03-01T00:00:00Z"),
  },
  {
    name: "dave",
    email: "dave@example.com",
    active: true,
    role: "viewer",
    createdAt: at("2026-04-01T00:00:00Z"),
  },
] as const;

// id は挿入順で 1..4。タイトル 4〜7 は LIKE のワイルドカードエスケープを試すため。
const ARTICLES = [
  { title: "Alpha", authorId: 1, publishedAt: at("2026-10-07T00:00:00Z"), views: 10, big: 10n },
  { title: "Beta", authorId: 1, publishedAt: at("2026-10-05T00:00:00Z"), views: 20, big: 9n },
  { title: "Gamma", authorId: 2, publishedAt: at("2026-09-01T00:00:00Z"), views: 30, big: null },
  { title: "Rate 100% done", authorId: 2, publishedAt: null, views: 40, big: null },
  { title: "Rate 100 done", authorId: 3, publishedAt: null, views: 50, big: null },
  { title: "snake_case", authorId: 4, publishedAt: null, views: 60, big: null },
  { title: "snakeXcase", authorId: 4, publishedAt: null, views: 70, big: null },
] as const;

const KV = [
  { key: "a", value: "one" },
  { key: "b", value: "two" },
  { key: "c", value: "three" },
] as const;

export function setup(): SetupResult {
  const client = new Database(":memory:");
  client.pragma("foreign_keys = ON");
  client.exec(DDL_SQLITE);
  const db = drizzle(client);
  db.insert(schema.authors)
    .values([...AUTHORS])
    .run();
  db.insert(schema.articles)
    .values([...ARTICLES])
    .run();
  db.insert(schema.kv)
    .values([...KV])
    .run();
  return {
    db,
    schema,
    meta: {
      authors: introspectTable(schema.authors, "sqlite"),
      articles: introspectTable(schema.articles, "sqlite"),
      kv: introspectTable(schema.kv, "sqlite"),
    },
    close: () => client.close(),
  };
}
