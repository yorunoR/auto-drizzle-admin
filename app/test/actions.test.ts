import { describe, expect, it, vi } from "vitest";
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

/** `listPath` の一覧から token を取って `POST /:model/` する。 */
async function postAction(
  a: ReturnType<typeof makeAdmin>,
  listPath: string,
  fields: Record<string, string | string[]>,
) {
  const csrf = csrfOf(await (await a.fetch(listPath)).text());
  const body = new URLSearchParams();
  body.set("_csrf", csrf);
  for (const [key, value] of Object.entries(fields)) {
    if (Array.isArray(value)) for (const v of value) body.append(key, v);
    else body.set(key, value);
  }
  return a.fetch(listPath, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded", origin: "http://localhost" },
    body: body.toString(),
  });
}

/** articles は何からも参照されないので、一括削除が必ず成功する。 */
const articlesWith = (over: Record<string, unknown> = {}) =>
  signedIn((a) => {
    a.register(schema.authors, {
      label: "Authors",
      listDisplay: ["id", "name"],
      toString: (row) => String(row.name),
    });
    a.register(schema.articles, {
      label: "Articles",
      listDisplay: ["id", "title", "authorId"],
      toString: (row) => String(row.title),
      ...over,
    });
    a.register(schema.kv, { label: "KV", listDisplay: ["key", "value"] });
  });

describe("bulk delete", () => {
  it("asks for nothing when no ids are selected", async () => {
    const a = await articlesWith();
    const res = await postAction(a, "/admin/articles/", { action: "delete_selected" });
    expect(res.status).toBe(303);
    const list = await (await a.fetch("/admin/articles/")).text();
    expect(list).toContain(t.noSelection);
    a.close();
  });

  it("refuses more than the maximum number of ids", async () => {
    const a = await articlesWith();
    const ids = Array.from({ length: 501 }, (_, i) => String(i + 1));
    const res = await postAction(a, "/admin/articles/", {
      action: "delete_selected",
      _selected: ids,
    });
    expect(res.status).toBe(303);
    const list = await (await a.fetch("/admin/articles/")).text();
    expect(list).toContain(t.tooManySelected(500));
    a.close();
  });

  it("shows a confirmation with the labels before deleting", async () => {
    const a = await articlesWith();
    const res = await postAction(a, "/admin/articles/?q=a&o=title", {
      action: "delete_selected",
      _selected: ["1", "2"],
    });
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain('id="action-confirm"');
    expect(html).toContain(t.confirmAction(t.deleteSelected));
    expect(html).toContain("Alpha");
    expect(html).toContain("Beta");
    // 状態を保ったまま送り返す。
    expect(html).toContain('action="/admin/articles/?q=a&amp;o=title"');
    a.close();
  });

  it("deletes the confirmed rows and counts them once", async () => {
    const a = await articlesWith();
    const res = await postAction(a, "/admin/articles/", {
      action: "delete_selected",
      _selected: ["1", "2", "1"],
      _confirm: "1",
    });
    expect(res.status).toBe(303);
    const list = await (await a.fetch("/admin/articles/")).text();
    expect(list).toContain(t.deletedMany(2));
    expect(list).not.toContain("Alpha");
    expect(list).not.toContain("Beta");
    a.close();
  });

  it("answers 403 without the delete permission", async () => {
    const a = await articlesWith({ permissions: { delete: false } });
    const res = await postAction(a, "/admin/articles/", {
      action: "delete_selected",
      _selected: ["1"],
      _confirm: "1",
    });
    expect(res.status).toBe(403);
    a.close();
  });

  it("warns when every selected row has already vanished", async () => {
    const a = await articlesWith();
    const res = await postAction(a, "/admin/articles/", {
      action: "delete_selected",
      _selected: ["999"],
    });
    expect(res.status).toBe(303);
    const list = await (await a.fetch("/admin/articles/")).text();
    expect(list).toContain(t.noSelection);
    a.close();
  });
});

describe("custom actions", () => {
  it("confirms, runs with the ids and shows the returned message", async () => {
    const run = vi.fn(async (_args: { ids: string[] }) => ({ message: "promoted 2" }));
    const a = await articlesWith({
      actions: [{ name: "promote", label: "Promote", confirm: true, run }],
    });

    const confirm = await postAction(a, "/admin/articles/", {
      action: "promote",
      _selected: ["1", "2"],
    });
    expect(confirm.status).toBe(200);
    expect(await confirm.text()).toContain(t.confirmAction("Promote"));
    expect(run).not.toHaveBeenCalled();

    const res = await postAction(a, "/admin/articles/", {
      action: "promote",
      _selected: ["1", "2"],
      _confirm: "1",
    });
    expect(res.status).toBe(303);
    expect(run).toHaveBeenCalledTimes(1);
    expect(run.mock.calls[0]?.[0]).toMatchObject({ ids: ["1", "2"] });

    const list = await (await a.fetch("/admin/articles/")).text();
    expect(list).toContain("promoted 2");
    a.close();
  });

  it("runs without confirmation when confirm is not set", async () => {
    const run = vi.fn(async (_args: { ids: string[] }) => {});
    const a = await articlesWith({
      actions: [{ name: "promote", label: "Promote", run }],
    });
    const res = await postAction(a, "/admin/articles/", { action: "promote", _selected: ["1"] });
    expect(res.status).toBe(303);
    expect(run).toHaveBeenCalledTimes(1);
    const list = await (await a.fetch("/admin/articles/")).text();
    expect(list).toContain(t.actionDone);
    a.close();
  });

  it("answers actionFailed when the action throws", async () => {
    const a = await articlesWith({
      actions: [
        {
          name: "promote",
          label: "Promote",
          run: () => {
            throw new Error("boom");
          },
        },
      ],
    });
    const res = await postAction(a, "/admin/articles/", { action: "promote", _selected: ["1"] });
    expect(res.status).toBe(303);
    const list = await (await a.fetch("/admin/articles/")).text();
    expect(list).toContain(t.actionFailed);
    expect(list).not.toContain("boom");
    a.close();
  });

  it("answers 403 without the change permission", async () => {
    const a = await articlesWith({
      permissions: { change: false },
      actions: [{ name: "promote", label: "Promote", run: async () => {} }],
    });
    const res = await postAction(a, "/admin/articles/", { action: "promote", _selected: ["1"] });
    expect(res.status).toBe(403);
    a.close();
  });

  it("rejects an unknown action", async () => {
    const a = await articlesWith({ actions: [] });
    const res = await postAction(a, "/admin/articles/", { action: "nope", _selected: ["1"] });
    expect(res.status).toBe(303);
    const list = await (await a.fetch("/admin/articles/")).text();
    expect(list).toContain(t.unknownAction);
    a.close();
  });
});
