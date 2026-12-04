import { describe, expect, it } from "vitest";
import { buildOrderBy, escapeLike, parseFieldValue, parsePk } from "../src/data/query.js";
import type { FieldMeta } from "../src/introspect/index.js";
import { introspectTable } from "../src/introspect/index.js";
import { articles, authors, kv } from "./fixtures/schema-sqlite.js";

const meta = {
  authors: introspectTable(authors, "sqlite"),
  articles: introspectTable(articles, "sqlite"),
  kv: introspectTable(kv, "sqlite"),
};

const field = (model: keyof typeof meta, key: string): FieldMeta => {
  const found = meta[model].fields.find((f) => f.key === key);
  if (!found) throw new Error(`no field ${key}`);
  return found;
};

/** 実際のスキーマでは作れない値域を持つ列を、テスト用に組み立てる。 */
const synthetic = (over: Partial<FieldMeta>): FieldMeta => ({
  key: "x",
  dbName: "x",
  kind: "number",
  notNull: false,
  hasDefault: false,
  isPrimaryKey: false,
  isAutoIncrement: false,
  isInteger: true,
  isLongText: false,
  isDateOnly: false,
  isGenerated: false,
  ...over,
});

describe("escapeLike", () => {
  it("escapes the backslash, percent and underscore", () => {
    expect(escapeLike("100%")).toBe("100\\%");
    expect(escapeLike("snake_case")).toBe("snake\\_case");
    expect(escapeLike("a\\b")).toBe("a\\\\b");
    expect(escapeLike("plain")).toBe("plain");
  });
});

describe("parseFieldValue: number", () => {
  it("accepts integers for an integer column and rejects the rest", () => {
    const views = field("articles", "views");
    expect(parseFieldValue(views, "42")).toBe(42);
    expect(parseFieldValue(views, "-7")).toBe(-7);
    expect(parseFieldValue(views, "1.5")).toBeNull();
    expect(parseFieldValue(views, "1e3")).toBeNull();
    expect(parseFieldValue(views, "")).toBeNull();
    expect(parseFieldValue(views, "abc")).toBeNull();
  });

  it("rejects integers that exceed the safe range", () => {
    const views = field("articles", "views");
    expect(parseFieldValue(views, "9007199254740993")).toBeNull();
  });

  it("accepts decimals for a non-integer column", () => {
    const score = field("articles", "score");
    expect(parseFieldValue(score, "1.5")).toBe(1.5);
    expect(parseFieldValue(score, "-0.25")).toBe(-0.25);
    expect(parseFieldValue(score, "1.2.3")).toBeNull();
  });

  it("honours the DB value range when the column records one", () => {
    const int16 = synthetic({ valueCheck: "int16" });
    expect(parseFieldValue(int16, "32767")).toBe(32767);
    expect(parseFieldValue(int16, "32768")).toBeNull();
    expect(parseFieldValue(int16, "-32769")).toBeNull();

    const int32 = synthetic({ valueCheck: "int32" });
    expect(parseFieldValue(int32, "2147483648")).toBeNull();
  });
});

describe("parseFieldValue: bigint", () => {
  it("parses integers into bigint and enforces int64", () => {
    const big = field("articles", "big");
    expect(parseFieldValue(big, "10")).toBe(10n);
    expect(parseFieldValue(big, "1.5")).toBeNull();
    expect(parseFieldValue(big, "abc")).toBeNull();

    const int64 = synthetic({ kind: "bigint", isInteger: false, valueCheck: "int64" });
    expect(parseFieldValue(int64, "9223372036854775807")).toBe(9223372036854775807n);
    expect(parseFieldValue(int64, "9223372036854775808")).toBeNull();
  });
});

describe("parseFieldValue: string / enum", () => {
  it("passes strings through, rejecting NUL", () => {
    const name = field("authors", "name");
    expect(parseFieldValue(name, "alice")).toBe("alice");
    expect(parseFieldValue(name, "a\u0000b")).toBeNull();
  });

  it("rejects a string that is not a uuid when the column is a uuid", () => {
    const uuid = synthetic({ kind: "string", isInteger: false, valueCheck: "uuid" });
    expect(parseFieldValue(uuid, "a1b2c3d4-0000-4000-8000-000000000001")).toBe(
      "a1b2c3d4-0000-4000-8000-000000000001",
    );
    expect(parseFieldValue(uuid, "nope")).toBeNull();
  });

  it("accepts only the declared enum values", () => {
    const role = field("authors", "role");
    expect(parseFieldValue(role, "admin")).toBe("admin");
    expect(parseFieldValue(role, "admin' OR 1=1")).toBeNull();
  });

  it("rejects every other kind", () => {
    expect(parseFieldValue(field("authors", "active"), "1")).toBeNull();
    expect(parseFieldValue(field("authors", "createdAt"), "2026-01-01")).toBeNull();
  });
});

describe("parsePk", () => {
  it("parses a numeric key and a text key", () => {
    expect(parsePk(meta.articles.pk, "3")).toBe(3);
    expect(parsePk(meta.kv.pk, "a")).toBe("a");
    expect(parsePk(meta.articles.pk, "3abc")).toBeNull();
  });
});

describe("buildOrderBy", () => {
  it("appends the primary key ascending unless it is already ordered", () => {
    expect(buildOrderBy(meta.articles, [])).toHaveLength(1);
    expect(buildOrderBy(meta.articles, [{ key: "views", desc: true }])).toHaveLength(2);
    expect(buildOrderBy(meta.articles, [{ key: "id", desc: true }])).toHaveLength(1);
  });

  it("throws for a column that does not exist", () => {
    expect(() => buildOrderBy(meta.articles, [{ key: "nope", desc: false }])).toThrow(
      'auto-drizzle-admin: unknown column "nope" on "articles"',
    );
  });
});
