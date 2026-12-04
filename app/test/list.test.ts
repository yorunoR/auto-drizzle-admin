import { describe, expect, it, vi } from "vitest";
import { MESSAGES } from "../src/messages.js";
import * as schema from "./fixtures/schema-sqlite.js";
import { csrfOf, form, makeAdmin } from "./helpers/app.js";

const messages = MESSAGES.en;

// ---- HTML からの取り出し (parse5 を足さずに、決まった形の markup を読む) ----

const strip = (s: string): string =>
  s
    .replace(/<[^>]*>/g, "")
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'")
    .trim();

const tbody = (html: string): string => /<tbody>([\s\S]*?)<\/tbody>/.exec(html)?.[1] ?? "";
const trs = (html: string): string[] =>
  [...tbody(html).matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map((m) => m[1] ?? "");
const tds = (tr: string): string[] =>
  [...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => strip(m[1] ?? ""));
/** チェックボックス列を除いた、`key` 番目のセルの文字列。 */
const column = (html: string, index: number): string[] =>
  trs(html).map((tr) => tds(tr)[index + 1] ?? "");
const rowCount = (html: string): number => trs(html).length;

/** 属性値の `&amp;` を戻す (URL をクエリとして読むため)。 */
const unesc = (s: string): string => s.replaceAll("&amp;", "&");

const header = (html: string, key: string) => {
  const th = new RegExp(`<th data-key="${key}" data-sort="([^"]+)">([\\s\\S]*?)</th>`).exec(html);
  if (th === null) throw new Error(`no header ${key}`);
  const href = /href="([^"]*)"/.exec(th[2] ?? "")?.[1];
  return { sort: th[1] ?? "", href: href === undefined ? null : unesc(href) };
};

const filterBlock = (html: string, key: string): string => {
  const m = new RegExp(`<div data-filter="${key}">([\\s\\S]*?)</div>`).exec(html);
  if (m === null) throw new Error(`no filter ${key}`);
  return m[1] ?? "";
};

const filterLinks = (html: string, key: string) =>
  [
    ...filterBlock(html, key).matchAll(/<li(?: class="selected")?><a href="([^"]*)">([^<]*)<\/a>/g),
  ].map((m) => ({
    href: m[1] ?? "",
    params: new URLSearchParams(unesc(m[1] ?? "").split("?")[1] ?? ""),
    label: strip(m[2] ?? ""),
  }));

const selectedLabel = (html: string, key: string): string | undefined => {
  const m = /<li class="selected"><a[^>]*>([^<]*)<\/a>/.exec(filterBlock(html, key));
  return m === null ? undefined : strip(m[1] ?? "");
};

const span = (html: string, cls: string): string | undefined =>
  new RegExp(`<span class="${cls}">([^<]*)</span>`).exec(html)?.[1];

const optionValues = (html: string): string[] => {
  const select = /<select name="action">([\s\S]*?)<\/select>/.exec(html)?.[1] ?? "";
  return [...select.matchAll(/<option value="([^"]*)"/g)].map((m) => m[1] ?? "");
};

// ---- ログイン済みの admin ----

const AUTHOR_DISPLAY = ["id", "name", "email", "active", "role"] as const;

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

const listAdmin = () =>
  signedIn((a) => {
    a.register(schema.authors, {
      label: "Authors",
      listDisplay: [...AUTHOR_DISPLAY],
      listDisplayLinks: ["name"],
      searchFields: ["name", "email"],
      listFilter: ["active", "role"],
      ordering: ["-name"],
      toString: (row) => String(row.name),
      actions: [{ name: "promote", label: "Promote", run: async () => {} }],
    });
    a.register(schema.articles, {
      label: "Articles",
      listDisplay: ["id", "title", "authorId", "views"],
      searchFields: ["title"],
      listFilter: ["authorId"],
      listPerPage: 3,
    });
    a.register(schema.kv, { label: "KV", listDisplay: ["key", "value"] });
  });

const text = async (a: ReturnType<typeof makeAdmin>, path: string) => (await a.fetch(path)).text();

describe("list page", () => {
  it("renders the table in the configured default order", async () => {
    const a = await listAdmin();
    const res = await a.fetch("/admin/authors/");
    const html = await res.text();
    expect(res.status).toBe(200);
    expect(html).toContain('id="result_list"');
    expect(html).toContain('id="changelist-search"');
    expect(column(html, 1)).toEqual(["dave", "carol", "bob", "alice"]);
    a.close();
  });

  it("answers an unknown model with 404", async () => {
    const a = await listAdmin();
    const res = await a.fetch("/admin/nope/");
    expect(res.status).toBe(404);
    expect(await res.text()).toContain(messages.notFound);
    a.close();
  });

  it("matches a wildcard in the search text literally", async () => {
    const a = await listAdmin();
    expect(column(await text(a, "/admin/articles/?q=%25"), 1)).toEqual(["Rate 100% done"]);
    expect(column(await text(a, "/admin/articles/?q=_"), 1)).toEqual(["snake_case"]);
    a.close();
  });

  it("ignores q when searchFields is empty and hides the search form", async () => {
    const a = await listAdmin();
    const html = await text(a, "/admin/kv/?q=zzz");
    expect(html).not.toContain('id="changelist-search"');
    expect(column(html, 0).sort()).toEqual(["a", "b", "c"]);
    a.close();
  });

  it.each([
    ["removes NUL characters", "a%00b", "ab"],
    ["trims surrounding whitespace", "%20%20ab%20", "ab"],
    ["cuts the text to 200 code points", "x".repeat(250), "x".repeat(200)],
    ["cuts astral characters by code point", "%F0%9F%98%80".repeat(201), "😀".repeat(200)],
  ])("normalizes the search text: %s", async (_name, q, echoed) => {
    const a = await listAdmin();
    const html = await text(a, `/admin/authors/?q=${q}`);
    const value = /name="q" value="([^"]*)"/.exec(html)?.[1];
    expect(value).toBe(echoed);
    a.close();
  });

  it("filters by a boolean and keeps q and o in every link", async () => {
    const a = await listAdmin();
    const html = await text(a, "/admin/authors/?q=a&o=name&f_active=1");
    expect(column(html, 1)).toEqual(["alice", "bob", "dave"]);
    expect(selectedLabel(html, "active")).toBe(messages.yes);
    const links = filterLinks(html, "active");
    expect(links.map((l) => l.label)).toEqual([messages.all, messages.yes, messages.no]);
    for (const link of links) {
      expect(link.params.get("q")).toBe("a");
      expect(link.params.get("o")).toBe("name");
    }
    expect(links[0]?.params.has("f_active")).toBe(false);
    expect(links[2]?.params.get("f_active")).toBe("0");
    a.close();
  });

  it("marks all as selected without a filter value", async () => {
    const a = await listAdmin();
    expect(selectedLabel(await text(a, "/admin/authors/"), "active")).toBe(messages.all);
    const bogus = await text(a, "/admin/authors/?f_role=nobody");
    expect(selectedLabel(bogus, "role")).toBe(messages.all);
    expect(rowCount(bogus)).toBe(4);
    a.close();
  });

  it("filters by an enum", async () => {
    const a = await listAdmin();
    const html = await text(a, "/admin/authors/?q=a&o=-name&f_role=viewer");
    expect(column(html, 1)).toEqual(["dave", "carol"]);
    expect(selectedLabel(html, "role")).toBe("viewer");
    const links = filterLinks(html, "role");
    expect(links.map((l) => l.label)).toEqual([messages.all, "admin", "editor", "viewer"]);
    for (const link of links) {
      expect(link.params.get("q")).toBe("a");
      expect(link.params.get("o")).toBe("-name");
    }
    a.close();
  });

  it("filters by a foreign key with the referenced model's labels", async () => {
    const a = await listAdmin();
    const html = await text(a, "/admin/articles/?q=a&o=title&f_authorId=2");
    expect(column(html, 1)).toEqual(["Gamma", "Rate 100% done"]);
    expect(selectedLabel(html, "authorId")).toBe("bob");
    const links = filterLinks(html, "authorId");
    expect(links.map((l) => l.label)).toEqual([messages.all, "dave", "carol", "bob", "alice"]);
    for (const link of links) {
      expect(link.params.get("q")).toBe("a");
      expect(link.params.get("o")).toBe("title");
    }
    a.close();
  });

  it("cycles the header link asc -> desc -> off and tracks data-sort", async () => {
    const a = await listAdmin();
    const none = header(await text(a, "/admin/authors/?q=a"), "name");
    expect(none.sort).toBe("none");
    expect(new URLSearchParams(none.href?.split("?")[1] ?? "").get("o")).toBe("name");

    const asc = header(await text(a, "/admin/authors/?q=a&o=name"), "name");
    expect(asc.sort).toBe("asc");
    expect(new URLSearchParams(asc.href?.split("?")[1] ?? "").get("o")).toBe("-name");

    const desc = header(await text(a, "/admin/authors/?q=a&o=-name"), "name");
    expect(desc.sort).toBe("desc");
    expect(new URLSearchParams(desc.href?.split("?")[1] ?? "").has("o")).toBe(false);
    a.close();
  });

  it("orders by the requested key", async () => {
    const a = await listAdmin();
    expect(column(await text(a, "/admin/authors/?o=name"), 1)).toEqual([
      "alice",
      "bob",
      "carol",
      "dave",
    ]);
    expect(column(await text(a, "/admin/authors/?o=-id"), 0)).toEqual(["4", "3", "2", "1"]);
    a.close();
  });

  it("ignores o on a key outside listDisplay", async () => {
    const a = await listAdmin();
    const html = await text(a, "/admin/authors/?o=createdAt,-bogus");
    expect(column(html, 1)).toEqual(["dave", "carol", "bob", "alice"]);
    for (const key of AUTHOR_DISPLAY) expect(header(html, key).sort).toBe("none");
    a.close();
  });

  it("paginates with p, this-page and the total", async () => {
    const a = await listAdmin();
    const first = await text(a, "/admin/articles/");
    expect(column(first, 0)).toEqual(["7", "6", "5"]);
    expect(span(first, "this-page")).toBe("1");
    expect(span(first, "result-count")).toBe(messages.resultCount(7));

    const second = await text(a, "/admin/articles/?p=2");
    expect(column(second, 0)).toEqual(["4", "3", "2"]);
    expect(span(second, "this-page")).toBe("2");

    expect(column(await text(a, "/admin/articles/?p=3"), 0)).toEqual(["1"]);

    const beyond = await a.fetch("/admin/articles/?p=99");
    expect(beyond.status).toBe(200);
    const html = await beyond.text();
    expect(rowCount(html)).toBe(0);
    expect(span(html, "result-count")).not.toBeUndefined();
    a.close();
  });

  it("treats a bad p as page 1", async () => {
    const a = await listAdmin();
    for (const p of ["0", "-2", "abc", "1.5", ""]) {
      expect(column(await text(a, `/admin/articles/?p=${encodeURIComponent(p)}`), 0)).toEqual([
        "7",
        "6",
        "5",
      ]);
    }
    a.close();
  });

  it("drops p from search, filter and sort links", async () => {
    const a = await listAdmin();
    const html = await text(a, "/admin/articles/?p=2&q=a");
    for (const link of filterLinks(html, "authorId")) expect(link.params.has("p")).toBe(false);
    expect(new URLSearchParams(header(html, "title").href?.split("?")[1] ?? "").has("p")).toBe(
      false,
    );
    a.close();
  });

  it("shows booleans as marks and null as a dash", async () => {
    const a = await listAdmin();
    const html = await text(a, "/admin/authors/?o=name");
    expect(column(html, 3)).toEqual([messages.yes, messages.yes, messages.no, messages.yes]);
    expect(column(html, 2)).toEqual([
      "alice@example.com",
      "bob@example.com",
      "-",
      "dave@example.com",
    ]);
    const firstRow = trs(html)[0] ?? "";
    expect(firstRow).toContain('data-bool="true"');
    const thirdRow = trs(html)[2] ?? "";
    expect(thirdRow).toContain('data-bool="false"');
    a.close();
  });

  it("links an FK cell to the referenced change page and listDisplayLinks to its own", async () => {
    const a = await listAdmin();
    const html = await text(a, "/admin/articles/?q=Gamma");
    expect(html).toContain('href="/admin/authors/2/change/"');
    const authors = await text(a, "/admin/authors/?o=name");
    expect(authors).toContain('href="/admin/authors/1/change/"');
    a.close();
  });

  it("offers delete_selected and custom actions, posting back to the same state", async () => {
    const a = await listAdmin();
    const html = await text(a, "/admin/authors/?q=a&o=name");
    expect(optionValues(html)).toEqual(["", "delete_selected", "promote"]);
    const action = /<form id="changelist-form" method="post" action="([^"]*)"/.exec(html)?.[1];
    expect(action === undefined ? action : unesc(action)).toBe("/admin/authors/?q=a&o=name");
    a.close();
  });
});

describe("list page permissions and failures", () => {
  const restricted = () =>
    signedIn((a) => {
      a.register(schema.authors, {
        label: "Authors",
        listDisplay: ["id", "name"],
        permissions: { add: false, change: false, delete: false },
        actions: [{ name: "promote", label: "Promote", run: async () => {} }],
      });
      a.register(schema.articles, {
        label: "Articles",
        listDisplay: ["id"],
        permissions: { view: false },
      });
      a.register(schema.kv, {
        label: "KV",
        listDisplay: ["key", "value"],
        formatters: {
          value: () => {
            throw new Error("formatter-exploded");
          },
        },
      });
    });

  it("answers 404 for a model without any permission", async () => {
    const a = await restricted();
    const res = await a.fetch("/admin/articles/");
    expect(res.status).toBe(404);
    a.close();
  });

  it("offers no actions and no add link without the permissions", async () => {
    const a = await restricted();
    const html = await text(a, "/admin/authors/");
    expect(optionValues(html)).toEqual([]);
    expect(html).not.toContain('class="addlink"');
    a.close();
  });

  it("renders 500 and logs the message of a throwing formatter", async () => {
    const a = await restricted();
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await a.fetch("/admin/kv/");
    expect(res.status).toBe(500);
    expect(await res.text()).toContain(messages.serverError);
    const logged = spy.mock.calls
      .flat()
      .map((arg) => (arg instanceof Error ? `${arg.message}\n${arg.stack}` : String(arg)))
      .join("\n");
    expect(logged).toContain("formatter-exploded");
    spy.mockRestore();
    a.close();
  });
});
