import { describe, expect, it } from "vitest";
import { introspectTable, toSnapshot } from "../src/introspect/index.js";
import { composite, noPk, posts, users } from "./fixtures/schema-sqlite.js";

const field = (meta: ReturnType<typeof introspectTable>, key: string) => {
  const found = meta.fields.find((f) => f.key === key);
  if (found === undefined) throw new Error(`no field ${key}`);
  return found;
};

describe("introspectTable (sqlite)", () => {
  it("maps every field of users", () => {
    expect(toSnapshot(introspectTable(users, "sqlite"))).toEqual({
      table: "users",
      tableName: "users",
      pk: {
        key: "id",
        dbName: "id",
        kind: "number",
        notNull: true,
        hasDefault: true,
        isPrimaryKey: true,
        isAutoIncrement: true,
        isInteger: true,
        isLongText: false,
        isDateOnly: false,
        isGenerated: false,
      },
      fields: [
        {
          key: "id",
          dbName: "id",
          kind: "number",
          notNull: true,
          hasDefault: true,
          isPrimaryKey: true,
          isAutoIncrement: true,
          isInteger: true,
          isLongText: false,
          isDateOnly: false,
          isGenerated: false,
        },
        {
          key: "email",
          dbName: "email",
          kind: "string",
          notNull: true,
          hasDefault: false,
          isPrimaryKey: false,
          isAutoIncrement: false,
          isInteger: false,
          isLongText: false,
          isDateOnly: false,
          isGenerated: false,
        },
        {
          key: "name",
          dbName: "name",
          kind: "string",
          notNull: false,
          hasDefault: false,
          isPrimaryKey: false,
          isAutoIncrement: false,
          isInteger: false,
          isLongText: false,
          isDateOnly: false,
          isGenerated: false,
        },
        {
          key: "role",
          dbName: "role",
          kind: "enum",
          enumValues: ["admin", "editor", "viewer"],
          notNull: true,
          hasDefault: true,
          isPrimaryKey: false,
          isAutoIncrement: false,
          isInteger: false,
          isLongText: false,
          isDateOnly: false,
          isGenerated: false,
        },
        {
          key: "isActive",
          dbName: "isActive",
          kind: "boolean",
          notNull: true,
          hasDefault: true,
          isPrimaryKey: false,
          isAutoIncrement: false,
          isInteger: false,
          isLongText: false,
          isDateOnly: false,
          isGenerated: false,
        },
        {
          key: "createdAt",
          dbName: "createdAt",
          kind: "date",
          notNull: true,
          hasDefault: false,
          isPrimaryKey: false,
          isAutoIncrement: false,
          isInteger: false,
          isLongText: false,
          isDateOnly: false,
          isGenerated: false,
        },
        {
          key: "metadata",
          dbName: "metadata",
          kind: "json",
          notNull: false,
          hasDefault: false,
          isPrimaryKey: false,
          isAutoIncrement: false,
          isInteger: false,
          isLongText: false,
          isDateOnly: false,
          isGenerated: false,
        },
      ],
    });
  });

  it("keeps the JS key separate from the DB column name", () => {
    const body = field(introspectTable(posts, "sqlite"), "body");
    expect(body.key).toBe("body");
    expect(body.dbName).toBe("post_body");
  });

  it("links a single-column foreign key to the target table and key", () => {
    const authorId = field(introspectTable(posts, "sqlite"), "authorId");
    expect(authorId.foreignKey?.table).toBe(users);
    expect(authorId.foreignKey?.column).toBe("id");
    // slug は全モデルが揃うまで分からないので undefined のまま。
    expect(authorId.foreignKey?.slug).toBeUndefined();
  });

  it("rejects a table without a primary key", () => {
    expect(() => introspectTable(noPk, "sqlite")).toThrow(
      'auto-drizzle-admin: table "no_pk" has no primary key',
    );
  });

  it("rejects a composite primary key", () => {
    expect(() => introspectTable(composite, "sqlite")).toThrow(
      'auto-drizzle-admin: table "composite" has a composite primary key (a, b); composite keys are not supported',
    );
  });

  it("rejects a postgres table when the dialect is sqlite", () => {
    expect(() => introspectTable(posts, "postgres")).toThrow(
      'auto-drizzle-admin: table "posts" is not a PostgreSQL table but dialect is "postgres"',
    );
  });
});
