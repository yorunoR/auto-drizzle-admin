import { describe, expect, it } from "vitest";
import { createAdmin, resolvedModels } from "../src/admin.js";
import type { Admin, AdminConfig, ModelAdminOptions } from "../src/types.js";
import { composite as pgComposite, users as pgUsers } from "./fixtures/schema-pg.js";
import {
  noPk,
  slugged,
  composite as sqliteComposite,
  posts as sqlitePosts,
  users,
} from "./fixtures/schema-sqlite.js";

const base: AdminConfig = {
  db: {},
  dialect: "sqlite",
  basePath: "/admin",
  secret: "s".repeat(32),
  auth: { verifyCredentials: async () => null },
};

const admin = (over: Partial<AdminConfig> = {}): Admin => createAdmin({ ...base, ...over });

const modelsOf = (a: Admin) => [...resolvedModels(a).values()];

describe("register: unknown columns", () => {
  const options: [keyof ModelAdminOptions<typeof users>, unknown][] = [
    ["listDisplay", ["nope"]],
    ["listDisplayLinks", ["nope"]],
    ["searchFields", ["nope"]],
    ["listFilter", ["nope"]],
    ["ordering", ["-nope"]],
    ["fields", ["nope"]],
    ["exclude", ["nope"]],
    ["readonlyFields", ["nope"]],
    ["fieldsets", [{ fields: ["nope"] }]],
    ["widgets", { nope: "text" }],
    ["formatters", { nope: () => "" }],
  ];

  it.each(options)("%s rejects an unknown column", (option, value) => {
    const a = admin();
    expect(() => a.register(users, { [option]: value } as never)).toThrow(
      `auto-drizzle-admin: users: option "${option}" references unknown column "nope"`,
    );
  });

  it("accepts a descending ordering on a known column", () => {
    const a = admin();
    a.register(users, { ordering: ["-createdAt"] });
    expect(modelsOf(a)[0]?.ordering).toEqual([{ key: "createdAt", desc: true }]);
  });
});

describe("register: slugs", () => {
  it("rejects a duplicate slug", () => {
    const a = admin();
    a.register(users);
    expect(() => a.register(sqlitePosts, { slug: "users" })).toThrow(
      'auto-drizzle-admin: posts: slug "users" is already registered',
    );
  });

  it("rejects the reserved slug _lang with the exact message", () => {
    const a = admin();
    expect(() => a.register(users, { slug: "_lang" })).toThrow(
      'auto-drizzle-admin: users: slug "_lang" is reserved',
    );
  });

  it("accepts the slug lang", () => {
    const a = admin();
    expect(() => a.register(users, { slug: "lang" })).not.toThrow();
  });

  it("rejects an invalid slug", () => {
    const a = admin();
    expect(() => a.register(users, { slug: "a b" })).toThrow(
      'auto-drizzle-admin: users: slug "a b" may contain only letters, digits, "_" and "-"',
    );
  });

  it("uses a custom slug", () => {
    const a = admin();
    a.register(users, { slug: "people", label: "People" });
    expect(modelsOf(a)[0]?.slug).toBe("people");
    expect(modelsOf(a)[0]?.label).toBe("People");
  });
});

describe("register: option checks", () => {
  it("rejects listFilter on a string field and accepts boolean, enum, date and FK", () => {
    expect(() => admin().register(users, { listFilter: ["email"] })).toThrow(
      'auto-drizzle-admin: users: listFilter "email" must be a boolean, enum, date or foreign key column',
    );
    expect(() =>
      admin().register(users, { listFilter: ["isActive", "role", "createdAt"] }),
    ).not.toThrow();
    const withFk = admin();
    withFk.register(users);
    expect(() => withFk.register(sqlitePosts, { listFilter: ["authorId"] })).not.toThrow();
  });

  it("rejects searchFields on a number field and accepts string and enum", () => {
    expect(() => admin().register(users, { searchFields: ["id"] })).toThrow(
      'auto-drizzle-admin: users: searchFields "id" must be a string or enum column',
    );
    expect(() => admin().register(users, { searchFields: ["email", "role"] })).not.toThrow();
  });

  it("rejects fields together with fieldsets", () => {
    expect(() =>
      admin().register(users, { fields: ["email"], fieldsets: [{ fields: ["name"] }] }),
    ).toThrow('auto-drizzle-admin: users: options "fields" and "fieldsets" cannot both be set');
  });

  it("rejects duplicate, empty and delete_selected action names", () => {
    const action = { name: "a", label: "A", run: async () => {} };
    expect(() => admin().register(users, { actions: [action, { ...action, label: "B" }] })).toThrow(
      'auto-drizzle-admin: users: duplicate action name "a"',
    );
    expect(() => admin().register(users, { actions: [{ ...action, name: "" }] })).toThrow(
      "auto-drizzle-admin: users: action name must be a non-empty string",
    );
    expect(() =>
      admin().register(users, { actions: [{ ...action, name: "delete_selected" }] }),
    ).toThrow('auto-drizzle-admin: users: action name "delete_selected" is reserved');
  });

  it("accepts listPerPage up to the selection cap", () => {
    expect(() => admin().register(users, { listPerPage: 500 })).not.toThrow();
    expect(() => admin().register(users, { listPerPage: 501 })).toThrow(
      "auto-drizzle-admin: users: listPerPage must be a positive integer of at most 500",
    );
    expect(() => admin().register(users, { listPerPage: 0 })).toThrow(/listPerPage/);
  });

  it("propagates the dialect mismatch and no-primary-key errors from introspection", () => {
    expect(() => admin().register(pgUsers)).toThrow(
      'auto-drizzle-admin: table "users" is not a SQLite table but dialect is "sqlite"',
    );
    expect(() => admin().register(noPk)).toThrow(
      'auto-drizzle-admin: table "no_pk" has no primary key',
    );
  });

  it("propagates the composite primary key error", () => {
    expect(() => admin().register(sqliteComposite)).toThrow(/has a composite primary key/);
    expect(() => admin().register(pgComposite)).toThrow(/is not a SQLite table/);
  });
});

describe("register: widget overrides", () => {
  it("accepts a widget the column allows", () => {
    expect(() => admin().register(users, { widgets: { email: "textarea" } })).not.toThrow();
    expect(() => admin().register(users, { widgets: { role: "text" } })).not.toThrow();
    expect(() => admin().register(users, { widgets: { createdAt: "text" } })).not.toThrow();
    expect(() => admin().register(users, { widgets: { metadata: "textarea" } })).not.toThrow();
  });

  it("rejects a widget the column does not allow, naming the kind", () => {
    expect(() => admin().register(users, { widgets: { isActive: "select" } })).toThrow(
      'auto-drizzle-admin: users: widget "select" is not allowed for field "isActive" (kind boolean)',
    );
    expect(() => admin().register(users, { widgets: { email: "date" } })).toThrow(
      'auto-drizzle-admin: users: widget "date" is not allowed for field "email" (kind string)',
    );
  });

  it("gives a foreign key the select widget", () => {
    const a = admin();
    a.register(users);
    expect(() => a.register(sqlitePosts, { widgets: { authorId: "select" } })).not.toThrow();
  });
});

describe("finalization", () => {
  it("throws on register after admin.app was accessed", () => {
    const a = admin();
    void a.app;
    expect(() => a.register(users)).toThrow(
      "auto-drizzle-admin: register() must be called before admin.app / admin.fetch is used",
    );
  });

  it("throws on register after admin.fetch was called", async () => {
    const a = admin();
    await a.fetch(new Request("http://localhost/admin/"));
    expect(() => a.register(users)).toThrow(/must be called before/);
  });

  it("returns the same app instance on repeated access", () => {
    const a = admin();
    expect(a.app).toBe(a.app);
  });

  it("sets foreignKey.slug when the referenced table is registered", () => {
    const a = admin();
    a.register(sqlitePosts);
    a.register(users);
    void a.app;
    const authorId = modelsOf(a)
      .find((m) => m.slug === "posts")
      ?.meta.fields.find((f) => f.key === "authorId");
    expect(authorId?.foreignKey?.slug).toBe("users");
  });

  it("leaves foreignKey.slug unset when the referenced table is not registered", () => {
    const a = admin();
    a.register(sqlitePosts);
    void a.app;
    const authorId = modelsOf(a)[0]?.meta.fields.find((f) => f.key === "authorId");
    expect(authorId?.foreignKey?.slug).toBeUndefined();
  });

  it("rejects an FK listFilter to an unregistered table on first app access", () => {
    const a = admin();
    a.register(sqlitePosts, { listFilter: ["authorId"] });
    expect(() => a.app).toThrow(
      'auto-drizzle-admin: posts: listFilter "authorId" needs the referenced table to be registered and referenced by its primary key',
    );
  });

  it("rejects widget select on an FK to an unregistered table", () => {
    const a = admin();
    a.register(sqlitePosts, { widgets: { authorId: "select" } });
    expect(() => a.app).toThrow(
      'auto-drizzle-admin: posts: widget "select" for "authorId" needs the referenced table to be registered and referenced by its primary key',
    );
  });

  it("accepts FK listFilter and select once the referenced table is registered", () => {
    const a = admin();
    a.register(users);
    a.register(sqlitePosts, { listFilter: ["authorId"], widgets: { authorId: "select" } });
    expect(() => a.app).not.toThrow();
  });
});

describe("ResolvedModel defaults", () => {
  it("resolves defaults for a bare registration", () => {
    const a = admin();
    a.register(users);
    const model = modelsOf(a)[0];
    expect(model?.listDisplay).toEqual(["id", "email", "name", "role", "isActive"]);
    expect(model?.listDisplayLinks).toEqual(["id"]);
    expect(model?.searchFields).toEqual([]);
    expect(model?.listFilter).toEqual([]);
    // 既定の並び順 (PK 降順) はクエリ層が足すので、ここでは空。
    expect(model?.ordering).toEqual([]);
    expect(model?.listPerPage).toBe(50);
    expect(model?.fieldsets).toEqual([
      { fields: ["id", "email", "name", "role", "isActive", "createdAt", "metadata"] },
    ]);
    expect([...(model?.readonlyFields ?? [])]).toEqual([]);
    expect(model?.toString({ id: 1 })).toBe("users #1");
  });

  it("applies exclude to the default list columns and the form", () => {
    const a = admin();
    a.register(users, { exclude: ["name", "role"] });
    const model = modelsOf(a)[0];
    expect(model?.listDisplay).toEqual(["id", "email", "isActive", "createdAt", "metadata"]);
    expect(model?.fieldsets[0]?.fields).toEqual([
      "id",
      "email",
      "isActive",
      "createdAt",
      "metadata",
    ]);
  });

  it("uses fields order and applies exclude to fields and fieldsets", () => {
    const byFields = admin();
    byFields.register(users, { fields: ["email", "name", "role"], exclude: ["name"] });
    expect(modelsOf(byFields)[0]?.fieldsets).toEqual([{ fields: ["email", "role"] }]);

    const byFieldsets = admin();
    byFieldsets.register(users, {
      fieldsets: [{ title: "Main", fields: ["email", "name"] }],
      exclude: ["name"],
    });
    expect(modelsOf(byFieldsets)[0]?.fieldsets).toEqual([{ title: "Main", fields: ["email"] }]);
  });

  it("uses a custom toString", () => {
    const a = admin();
    a.register(users, { toString: (row) => `#${row.email}` });
    expect(modelsOf(a)[0]?.toString({ email: "a@example.com" })).toBe("#a@example.com");
  });

  it("normalizes permissions: boolean, function and undefined (unset delete inherits view)", () => {
    const a = admin();
    a.register(users, { permissions: { view: (user) => user.id === "a", change: false } });
    const model = modelsOf(a)[0];
    const can = (perm: "view" | "add" | "change" | "delete", id: string) =>
      model?.permissions[perm]({ id, name: id });
    expect(can("view", "a")).toBe(true);
    expect(can("view", "b")).toBe(false);
    // unset の add は view に従う
    expect(can("add", "a")).toBe(true);
    expect(can("add", "b")).toBe(false);
    // 明示した change は view を継承しない
    expect(can("change", "a")).toBe(false);
    // unset の delete は view に従う
    expect(can("delete", "b")).toBe(false);
  });

  it("keeps registration order", () => {
    const a = admin();
    a.register(sqlitePosts);
    a.register(users);
    expect(modelsOf(a).map((m) => m.slug)).toEqual(["posts", "users"]);
  });
});

describe("register: password widget restrictions", () => {
  it("rejects the password widget on the primary key", () => {
    expect(() => admin().register(slugged, { widgets: { code: "password" } })).toThrow(
      'auto-drizzle-admin: slugged: the primary key "code" cannot use the password widget',
    );
  });

  it("rejects a password column in searchFields", () => {
    expect(() =>
      admin().register(users, { widgets: { email: "password" }, searchFields: ["email"] }),
    ).toThrow(
      'auto-drizzle-admin: users: field "email" uses the password widget and cannot be in searchFields',
    );
  });

  it("rejects a password column in ordering", () => {
    expect(() =>
      admin().register(users, { widgets: { email: "password" }, ordering: ["email"] }),
    ).toThrow(
      'auto-drizzle-admin: users: field "email" uses the password widget and cannot be in ordering',
    );
  });

  it("accepts the widget on a field outside searchFields and ordering", () => {
    expect(() => admin().register(users, { widgets: { email: "password" } })).not.toThrow();
  });
});
