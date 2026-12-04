import { describe, expect, it } from "vitest";
import { MESSAGES } from "../src/messages.js";
import * as schema from "./fixtures/schema-sqlite.js";
import { csrfOf, form, makeAdmin } from "./helpers/app.js";

const t = MESSAGES.en;

type Register = NonNullable<NonNullable<Parameters<typeof makeAdmin>[0]>["register"]>;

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

async function postForm(
  a: ReturnType<typeof makeAdmin>,
  path: string,
  fields: Record<string, string>,
) {
  const csrf = csrfOf(await (await a.fetch(path)).text());
  return a.fetch(path, form({ _csrf: csrf, ...fields }));
}

const base = () =>
  signedIn((a) => {
    a.register(schema.authors, {
      label: "Authors",
      listDisplay: ["id", "name", "email"],
      toString: (row) => String(row.name),
    });
    a.register(schema.articles, {
      label: "Articles",
      listDisplay: ["id", "title", "authorId"],
      toString: (row) => String(row.title),
    });
    // 外部キーから参照されないテーブル: 単体削除の経路を試す。
    a.register(schema.kv, {
      label: "KV",
      listDisplay: ["key", "value"],
      toString: (row) => String(row.value),
    });
  });

describe("delete page", () => {
  it("shows the confirmation with the object label and a cancel link", async () => {
    const a = await base();
    const res = await a.fetch("/admin/kv/a/delete/");
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain('id="delete-form"');
    expect(html).toContain(t.confirmDelete("one"));
    expect(html).toContain('href="/admin/kv/a/change/"');
    a.close();
  });

  it("deletes the row and redirects with a success message", async () => {
    const a = await base();
    const res = await postForm(a, "/admin/kv/a/delete/", {});
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("/admin/kv/");

    const list = await (await a.fetch("/admin/kv/")).text();
    expect(list).not.toContain("<td>one</td>");
    expect(list).toContain(t.deleted("one"));
    a.close();
  });

  it("answers 404 for a key that does not exist", async () => {
    const a = await base();
    expect((await a.fetch("/admin/kv/zzz/delete/")).status).toBe(404);
    a.close();
  });

  it("answers 403 without the delete permission", async () => {
    const a = await signedIn((x) => {
      x.register(schema.kv, {
        label: "KV",
        listDisplay: ["key", "value"],
        permissions: { delete: false },
        toString: (row) => String(row.value),
      });
    });
    expect((await a.fetch("/admin/kv/a/delete/")).status).toBe(403);
    a.close();
  });

  it("shows the foreign key message when the row is still referenced", async () => {
    const a = await base();
    // author 1 (alice) は articles から参照されている。
    const res = await postForm(a, "/admin/authors/1/delete/", {});
    expect(res.status).toBe(303);
    const list = await (await a.fetch("/admin/authors/")).text();
    expect(list).toContain(t.dbForeignKey);
    expect(list).not.toContain("INSERT INTO");
    expect(list).toContain("alice");
    a.close();
  });

  it("answers with hookFailed when beforeDelete throws", async () => {
    const a = await signedIn((x) => {
      x.register(schema.kv, {
        label: "KV",
        listDisplay: ["key", "value"],
        toString: (row) => String(row.value),
        hooks: {
          beforeDelete: () => {
            throw new Error("boom");
          },
        },
      });
    });
    const res = await postForm(a, "/admin/kv/a/delete/", {});
    expect(res.status).toBe(303);
    const list = await (await a.fetch("/admin/kv/")).text();
    expect(list).toContain(t.hookFailed);
    expect(list).toContain("one");
    a.close();
  });
});
