import { describe, expect, it } from "vitest";
import { introspectTable } from "../src/introspect/index.js";
import { composite, identityPk, noPk, posts, users } from "./fixtures/schema-pg.js";

const meta = introspectTable(users, "postgres");
const field = (key: string) => {
  const found = meta.fields.find((f) => f.key === key);
  if (found === undefined) throw new Error(`no field ${key}`);
  return found;
};

describe("introspectTable (postgres)", () => {
  it("derives kinds from dataType", () => {
    expect(field("email").kind).toBe("string");
    expect(field("age").kind).toBe("number");
    expect(field("isActive").kind).toBe("boolean");
    expect(field("createdAt").kind).toBe("date");
    expect(field("metadata").kind).toBe("json");
  });

  it("treats a pg enum column as an enum with its values", () => {
    expect(field("role").kind).toBe("enum");
    expect(field("role").enumValues).toEqual(["admin", "editor", "viewer"]);
  });

  it("marks serial PKs and identity PKs as auto-increment, identity as generated", () => {
    const id = field("id");
    expect(id.isPrimaryKey).toBe(true);
    expect(id.isAutoIncrement).toBe(true);
    expect(id.isGenerated).toBe(false);

    // 主キーでない identity 列は「行の自動キー」ではないので自動採番扱いにしない。
    const seq = field("seq");
    expect(seq.isAutoIncrement).toBe(false);
    expect(seq.isGenerated).toBe(true);
    expect(seq.notNull).toBe(true);

    const identity = introspectTable(identityPk, "postgres").pk;
    expect(identity.isPrimaryKey).toBe(true);
    expect(identity.isAutoIncrement).toBe(true);
    expect(identity.isGenerated).toBe(true);
  });

  it("distinguishes long text, integer and date-only columns", () => {
    expect(field("bio").isLongText).toBe(true);
    expect(field("email").isLongText).toBe(false);
    expect(field("age").isInteger).toBe(true);
    expect(field("email").isInteger).toBe(false);
  });

  it("records the calendar-date columns regardless of mode", () => {
    // mode: "string" は kind string のまま、isDateOnly が立つ。
    expect(field("birthday").kind).toBe("string");
    expect(field("birthday").isDateOnly).toBe(true);
    expect(field("birthdayDate").kind).toBe("date");
    expect(field("birthdayDate").isDateOnly).toBe(true);
    expect(field("createdAt").isDateOnly).toBe(false);
  });

  it("records the DB value range for integer and uuid columns", () => {
    expect(field("age").valueCheck).toBe("int32");
    expect(field("score").valueCheck).toBe("int16");
    expect(field("views").valueCheck).toBe("int64");
    expect(field("externalId").valueCheck).toBe("uuid");
    expect(field("email").valueCheck).toBeUndefined();
  });

  it("links a single-column foreign key", () => {
    const authorId = introspectTable(posts, "postgres").fields.find((f) => f.key === "authorId");
    expect(authorId?.foreignKey?.table).toBe(users);
    expect(authorId?.foreignKey?.column).toBe("id");
  });

  it("rejects a table without a primary key", () => {
    expect(() => introspectTable(noPk, "postgres")).toThrow(
      'auto-drizzle-admin: table "no_pk" has no primary key',
    );
  });

  it("rejects a composite primary key", () => {
    expect(() => introspectTable(composite, "postgres")).toThrow(/has a composite primary key/);
  });

  it("rejects a sqlite table when the dialect is postgres", () => {
    expect(() => introspectTable(posts as never, "sqlite")).toThrow(
      'auto-drizzle-admin: table "posts" is not a SQLite table but dialect is "sqlite"',
    );
  });
});
