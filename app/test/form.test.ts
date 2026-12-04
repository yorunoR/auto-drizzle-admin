import { describe, expect, it, vi } from "vitest";
import type { ModelAdminOptions } from "../src/index.js";
import { MESSAGES } from "../src/messages.js";
import * as schema from "./fixtures/schema-sqlite.js";
import { csrfOf, form, makeAdmin } from "./helpers/app.js";

const t = MESSAGES.en;

const strip = (s: string): string =>
  s
    .replace(/<[^>]*>/g, "")
    .replaceAll("&amp;", "&")
    .replaceAll("&#39;", "'")
    .replaceAll("&quot;", '"')
    .trim();

const errorList = (html: string): string[] =>
  [...html.matchAll(/<ul class="errorlist"><li>([^<]*)<\/li><\/ul>/g)].map((m) =>
    strip(m[1] ?? ""),
  );

const inputValue = (html: string, name: string): string | undefined =>
  new RegExp(`name="${name}"[^>]*value="([^"]*)"`).exec(html)?.[1];

const hasInput = (html: string, name: string): boolean =>
  new RegExp(`<(input|select|textarea)[^>]*name="${name}"`).test(html);

type Over = NonNullable<Parameters<typeof makeAdmin>[0]>;
type Register = NonNullable<Over["register"]>;

async function signedIn(register: Register) {
  const a = makeAdmin({ register });
  const csrf = csrfOf(await (await a.fetch("/admin/login/")).text());
  const res = await a.fetch(
    "/admin/login/",
    form({ _csrf: csrf, username: "admin", password: "pw", next: "" }),
  );
  if (res.status !== 303) throw new Error(`login failed: ${res.status}`);
  return a;
}

const authorsAdmin = (over: ModelAdminOptions<typeof schema.authors> = {}) =>
  signedIn((a) => {
    a.register(schema.authors, {
      label: "Authors",
      listDisplay: ["id", "name", "email", "active", "role"],
      ordering: ["-name"],
      toString: (row) => String(row.name),
      ...over,
    });
    a.register(schema.articles, {
      label: "Articles",
      listDisplay: ["id", "title", "authorId", "views"],
      toString: (row) => String(row.title),
    });
    a.register(schema.kv, { label: "KV", listDisplay: ["key", "value"] });
  });

/** フォームの hidden `_csrf` を取って POST する。 */
async function postForm(
  a: ReturnType<typeof makeAdmin>,
  path: string,
  fields: Record<string, string>,
) {
  const csrf = csrfOf(await (await a.fetch(path)).text());
  return a.fetch(path, form({ _csrf: csrf, ...fields }));
}

describe("add page", () => {
  it("renders the form without the autoincrement key", async () => {
    const a = await authorsAdmin();
    const html = await (await a.fetch("/admin/authors/add/")).text();
    expect(html).toContain('id="model-form"');
    expect(hasInput(html, "id")).toBe(false);
    expect(hasInput(html, "name")).toBe(true);
    expect(hasInput(html, "active")).toBe(true);
    expect(html).toContain(t.saveAndAddAnother);
    a.close();
  });

  it("creates a row and redirects to the list with a success message", async () => {
    const a = await authorsAdmin();
    const res = await postForm(a, "/admin/authors/add/", {
      name: "erin",
      email: "",
      active: "on",
      role: "editor",
    });
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("/admin/authors/");

    const list = await (await a.fetch("/admin/authors/")).text();
    expect(list).toContain("erin");
    expect(list).toContain(t.added("erin"));
    a.close();
  });

  it("save and continue goes to the new change page", async () => {
    const a = await authorsAdmin();
    const res = await postForm(a, "/admin/authors/add/", {
      name: "erin",
      active: "on",
      role: "viewer",
      _continue: "",
    });
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("/admin/authors/5/change/");
    a.close();
  });

  it("save and add another goes back to the add page", async () => {
    const a = await authorsAdmin();
    const res = await postForm(a, "/admin/authors/add/", {
      name: "erin",
      active: "on",
      role: "viewer",
      _addanother: "",
    });
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("/admin/authors/add/");
    a.close();
  });

  it("re-renders with field errors and the submitted values on 400", async () => {
    const a = await authorsAdmin();
    const res = await postForm(a, "/admin/authors/add/", {
      name: "",
      role: "nobody",
      active: "on",
    });
    expect(res.status).toBe(400);
    const html = await res.text();
    expect(html).toContain(t.formHasErrors);
    expect(errorList(html)).toContain(t.required);
    expect(errorList(html)).toContain(t.invalidChoice);
    expect(inputValue(html, "name")).toBe("");
    a.close();
  });

  it("rejects a non-numeric value on a number column", async () => {
    const a = await authorsAdmin();
    const res = await postForm(a, "/admin/articles/add/", {
      title: "x",
      authorId: "1",
      views: "abc",
    });
    expect(res.status).toBe(400);
    expect(errorList(await res.text())).toContain(t.invalidNumber);
    a.close();
  });
});

describe("change page", () => {
  it("pre-fills the values, shows the key read-only and offers delete", async () => {
    const a = await authorsAdmin();
    const html = await (await a.fetch("/admin/authors/1/change/")).text();
    expect(inputValue(html, "name")).toBe("alice");
    expect(hasInput(html, "id")).toBe(false);
    expect(html).toContain('class="deletelink"');
    a.close();
  });

  it("updates the row and redirects with a success message", async () => {
    const a = await authorsAdmin();
    const res = await postForm(a, "/admin/authors/1/change/", {
      name: "alicia",
      email: "alice@example.com",
      active: "on",
      role: "admin",
      createdAt: "2026-01-01T00:00",
    });
    expect(res.status).toBe(303);
    const list = await (await a.fetch("/admin/authors/")).text();
    expect(list).toContain("alicia");
    expect(list).toContain(t.changed("alicia"));
    a.close();
  });

  it("keeps the stored value when a password field is left empty", async () => {
    const a = await signedIn((x) => {
      x.register(schema.authors, {
        label: "Authors",
        listDisplay: ["id", "name", "email"],
        widgets: { email: "password" },
        toString: (row) => String(row.name),
      });
    });
    const page = await (await a.fetch("/admin/authors/1/change/")).text();
    // 値は描き戻さない。
    expect(inputValue(page, "email")).toBeUndefined();

    const res = await postForm(a, "/admin/authors/1/change/", {
      name: "alice2",
      email: "",
      active: "on",
      role: "admin",
      createdAt: "2026-01-01T00:00",
    });
    expect(res.status).toBe(303);
    const shown = await (await a.fetch("/admin/authors/1/change/")).text();
    expect(shown).toContain(t.change);
    const list = await (await a.fetch("/admin/authors/")).text();
    expect(list).toContain("alice2");

    // 保存値を直接確かめる (画面には password は出ない)。
    const db = a.db as unknown as {
      select(): { from(table: unknown): Promise<{ id: number; email: string | null }[]> };
    };
    const rows = await db.select().from(schema.authors);
    expect(rows.find((row) => row.id === 1)?.email).toBe("alice@example.com");
    a.close();
  });
});

describe("hooks and validate", () => {
  it("puts validate() errors on the field or on the form", async () => {
    const a = await authorsAdmin({
      validate: (data: Record<string, unknown>) =>
        data.name === "taken" ? { name: "name is taken", form: "cannot save" } : undefined,
    });
    const res = await postForm(a, "/admin/authors/add/", {
      name: "taken",
      active: "on",
      role: "viewer",
    });
    expect(res.status).toBe(400);
    const html = await res.text();
    expect(errorList(html)).toContain("name is taken");
    expect(html).toContain("cannot save");
    a.close();
  });

  it("answers 400 with hookFailed when beforeSave throws", async () => {
    const a = await authorsAdmin({
      hooks: {
        beforeSave: () => {
          throw new Error("boom");
        },
      },
    });
    const res = await postForm(a, "/admin/authors/add/", {
      name: "erin",
      active: "on",
      role: "viewer",
    });
    expect(res.status).toBe(400);
    expect(await res.text()).toContain(t.hookFailed);
    a.close();
  });

  it("saves anyway and adds a warning when afterSave throws", async () => {
    const a = await authorsAdmin({
      hooks: {
        afterSave: () => {
          throw new Error("boom");
        },
      },
    });
    const res = await postForm(a, "/admin/authors/add/", {
      name: "erin",
      active: "on",
      role: "viewer",
    });
    expect(res.status).toBe(303);
    const list = await (await a.fetch("/admin/authors/")).text();
    expect(list).toContain(t.afterSaveFailed);
    expect(list).toContain("erin");
    a.close();
  });
});

describe("permissions", () => {
  const restricted = () =>
    signedIn((a) => {
      a.register(schema.authors, {
        label: "Authors",
        listDisplay: ["id", "name"],
        permissions: { add: false, change: false, delete: false },
        toString: (row) => String(row.name),
      });
    });

  it("answers 403 on the add page without add", async () => {
    const a = await restricted();
    expect((await a.fetch("/admin/authors/add/")).status).toBe(403);
    a.close();
  });

  it("renders the change page read-only without change", async () => {
    const a = await restricted();
    const res = await a.fetch("/admin/authors/1/change/");
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).not.toContain(t.saveAndAddAnother);
    expect(hasInput(html, "name")).toBe(false);
    a.close();
  });

  it("answers 403 on a change POST without change", async () => {
    const a = await restricted();
    const res = await postForm(a, "/admin/authors/1/change/", { name: "x" });
    expect(res.status).toBe(403);
    a.close();
  });

  it("answers 404 for an unknown model and an unknown key", async () => {
    const a = await authorsAdmin();
    expect((await a.fetch("/admin/nope/add/")).status).toBe(404);
    expect((await a.fetch("/admin/authors/999/change/")).status).toBe(404);
    a.close();
  });
});

describe("foreign keys", () => {
  it("renders a select with the referenced labels", async () => {
    const a = await authorsAdmin();
    const html = await (await a.fetch("/admin/articles/add/")).text();
    expect(html).toContain('<select name="authorId"');
    expect(html).toContain(">dave</option>");
    expect(html).toContain(">alice</option>");
    a.close();
  });

  it("falls back to a plain input when the referenced model is not viewable", async () => {
    const a = await signedIn((x) => {
      x.register(schema.authors, {
        label: "Authors",
        listDisplay: ["id", "name"],
        permissions: { view: false },
      });
      x.register(schema.articles, { label: "Articles", listDisplay: ["id", "title", "authorId"] });
    });
    const html = await (await a.fetch("/admin/articles/add/")).text();
    expect(html).not.toContain('<select name="authorId"');
    expect(hasInput(html, "authorId")).toBe(true);
    expect(html).not.toContain(">Open list</a>");
    a.close();
  });

  it("falls back to a plain input and links the list when there are too many choices", async () => {
    const a = await signedIn((x) => {
      x.register(schema.authors, {
        label: "Authors",
        listDisplay: ["id", "name"],
        toString: (r) => String(r.name),
      });
      x.register(schema.articles, { label: "Articles", listDisplay: ["id", "title", "authorId"] });
    });
    const rows = Array.from({ length: 201 }, (_, i) => ({ name: `bulk-${i}` }));
    const raw = a.db as {
      insert(table: unknown): { values(rows: unknown): { run(): unknown } };
    };
    raw.insert(schema.authors).values(rows).run();

    const html = await (await a.fetch("/admin/articles/add/")).text();
    expect(html).not.toContain('<select name="authorId"');
    expect(hasInput(html, "authorId")).toBe(true);
    expect(html).toContain('href="/admin/authors/"');
    expect(html).toContain(t.fkTooMany);
    a.close();
  });
});

describe("database errors", () => {
  it("shows the unique message on a duplicate key", async () => {
    const a = await authorsAdmin();
    const res = await postForm(a, "/admin/authors/add/", {
      name: "alice",
      active: "on",
      role: "viewer",
    });
    expect(res.status).toBe(400);
    const html = await res.text();
    expect(html).toContain(t.dbUnique);
    expect(html).not.toContain("UNIQUE constraint failed");
    a.close();
  });

  it("does not leak the SQL into the page or the log", async () => {
    const a = await authorsAdmin();
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await postForm(a, "/admin/authors/add/", {
      name: "alice",
      active: "on",
      role: "viewer",
    });
    const html = await res.text();
    expect(html).not.toContain("INSERT INTO");
    const logged = spy.mock.calls.flat().map(String).join("\n");
    expect(logged).not.toContain("INSERT INTO");
    spy.mockRestore();
    a.close();
  });
});
