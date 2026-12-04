import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createRepository, type ListParams } from "../src/data/repository.js";
import { type SetupResult, setup } from "./helpers/db.js";

const NOW = new Date("2026-10-06T16:00:00Z"); // Asia/Tokyo では 2026-10-07

let ctx: SetupResult;
let repo: ReturnType<typeof createRepository>;

beforeEach(() => {
  ctx = setup();
  repo = createRepository({
    db: ctx.db,
    dialect: "sqlite",
    timeZone: "Asia/Tokyo",
    now: () => NOW,
  });
});
afterEach(() => ctx.close());

const params = (over: Partial<ListParams> = {}): ListParams => ({
  searchFields: [],
  filters: {},
  ordering: [],
  page: 1,
  perPage: 50,
  ...over,
});

const titles = (rows: Record<string, unknown>[]) => rows.map((r) => r.title);
const ids = (rows: Record<string, unknown>[]) => rows.map((r) => r.id);

describe("repository.list", () => {
  it("returns every row with the primary key ascending when no ordering is given", async () => {
    const { rows, total } = await repo.list(ctx.meta.articles, params());
    expect(total).toBe(7);
    expect(ids(rows)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it("paginates with a 1-based page and reports the unpaged total", async () => {
    const page2 = await repo.list(ctx.meta.articles, params({ perPage: 3, page: 2 }));
    expect(ids(page2.rows)).toEqual([4, 5, 6]);
    expect(page2.total).toBe(7);
  });

  it("searches case-insensitively across the given fields", async () => {
    const { rows } = await repo.list(
      ctx.meta.articles,
      params({ searchFields: ["title"], q: "RATE" }),
    );
    expect(titles(rows)).toEqual(["Rate 100% done", "Rate 100 done"]);
  });

  it("escapes LIKE wildcards", async () => {
    const percent = await repo.list(
      ctx.meta.articles,
      params({ searchFields: ["title"], q: "100%" }),
    );
    expect(titles(percent.rows)).toEqual(["Rate 100% done"]);

    const underscore = await repo.list(
      ctx.meta.articles,
      params({ searchFields: ["title"], q: "snake_" }),
    );
    expect(titles(underscore.rows)).toEqual(["snake_case"]);
  });

  it("treats a blank search term as no search", async () => {
    const { total } = await repo.list(
      ctx.meta.articles,
      params({ searchFields: ["title"], q: "  " }),
    );
    expect(total).toBe(7);
  });

  it("filters boolean, enum and foreign keys", async () => {
    const active = await repo.list(ctx.meta.authors, params({ filters: { active: "1" } }));
    expect(ids(active.rows)).toEqual([1, 2, 4]);

    const inactive = await repo.list(ctx.meta.authors, params({ filters: { active: "0" } }));
    expect(ids(inactive.rows)).toEqual([3]);

    const admins = await repo.list(ctx.meta.authors, params({ filters: { role: "admin" } }));
    expect(ids(admins.rows)).toEqual([1]);

    const byAuthor = await repo.list(ctx.meta.articles, params({ filters: { authorId: "2" } }));
    expect(titles(byAuthor.rows)).toEqual(["Gamma", "Rate 100% done"]);
  });

  it("ignores unknown filter keys and values the column cannot hold", async () => {
    const unknown = await repo.list(ctx.meta.articles, params({ filters: { nope: "1" } }));
    expect(unknown.total).toBe(7);

    const badEnum = await repo.list(ctx.meta.authors, params({ filters: { role: "nobody" } }));
    expect(badEnum.total).toBe(4);

    const badFk = await repo.list(ctx.meta.articles, params({ filters: { authorId: "abc" } }));
    expect(badFk.total).toBe(7);

    const badBool = await repo.list(ctx.meta.authors, params({ filters: { active: "yes" } }));
    expect(badBool.total).toBe(4);
  });

  it("filters timestamps by calendar presets in the configured time zone", async () => {
    const today = await repo.list(ctx.meta.articles, params({ filters: { publishedAt: "today" } }));
    // 2026-10-07 00:00Z は JST で 10-07 09:00。
    expect(titles(today.rows)).toEqual(["Alpha"]);

    const past7 = await repo.list(ctx.meta.articles, params({ filters: { publishedAt: "past7" } }));
    expect(titles(past7.rows)).toEqual(["Alpha", "Beta"]);

    const month = await repo.list(ctx.meta.articles, params({ filters: { publishedAt: "month" } }));
    expect(titles(month.rows)).toEqual(["Alpha", "Beta"]);

    const year = await repo.list(ctx.meta.articles, params({ filters: { publishedAt: "year" } }));
    expect(titles(year.rows)).toEqual(["Alpha", "Beta", "Gamma"]);
  });

  it("ignores an unknown date preset", async () => {
    const { total } = await repo.list(
      ctx.meta.articles,
      params({ filters: { publishedAt: "yesterday" } }),
    );
    expect(total).toBe(7);
  });

  it("orders by the requested key and appends the primary key as a tiebreaker", async () => {
    const byViews = await repo.list(
      ctx.meta.articles,
      params({ ordering: [{ key: "views", desc: true }] }),
    );
    expect(ids(byViews.rows)).toEqual([7, 6, 5, 4, 3, 2, 1]);

    const byAuthor = await repo.list(
      ctx.meta.articles,
      params({ ordering: [{ key: "authorId", desc: false }] }),
    );
    expect(ids(byAuthor.rows)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it("returns rows as plain objects keyed by the drizzle property names", async () => {
    const { rows } = await repo.list(ctx.meta.authors, params({ perPage: 1 }));
    expect(Object.keys(rows[0] ?? {}).sort()).toEqual(
      ["active", "createdAt", "email", "id", "name", "role"].sort(),
    );
  });
});

describe("repository.get / getMany", () => {
  it("finds a row by a valid primary key", async () => {
    const row = await repo.get(ctx.meta.articles, "3");
    expect(row?.title).toBe("Gamma");
  });

  it("returns null for a malformed or missing key", async () => {
    expect(await repo.get(ctx.meta.articles, "abc")).toBeNull();
    expect(await repo.get(ctx.meta.articles, "9999")).toBeNull();
  });

  it("loads many rows, dropping invalid keys and duplicates", async () => {
    const rows = await repo.getMany(ctx.meta.articles, ["1", "2", "2", "abc", "9999"]);
    expect(ids(rows)).toEqual([1, 2]);
  });

  it("returns an empty array when nothing parses", async () => {
    expect(await repo.getMany(ctx.meta.articles, ["abc"])).toEqual([]);
  });
});

describe("repository.create / update / delete", () => {
  it("inserts and returns the stored row", async () => {
    const row = await repo.create(ctx.meta.articles, { title: "Delta", authorId: 1 });
    expect(row.id).toBe(8);
    expect(row.title).toBe("Delta");
  });

  it("propagates a foreign key violation", async () => {
    await expect(repo.create(ctx.meta.articles, { title: "Nope", authorId: 99 })).rejects.toThrow();
  });

  it("updates and returns the row", async () => {
    const row = await repo.update(ctx.meta.articles, "1", { title: "Alpha 2" });
    expect(row?.title).toBe("Alpha 2");
    expect((await repo.get(ctx.meta.articles, "1"))?.title).toBe("Alpha 2");
  });

  it("treats an empty update as a read", async () => {
    const row = await repo.update(ctx.meta.articles, "1", {});
    expect(row?.title).toBe("Alpha");
  });

  it("returns null when updating a malformed or missing key", async () => {
    expect(await repo.update(ctx.meta.articles, "abc", { title: "x" })).toBeNull();
    expect(await repo.update(ctx.meta.articles, "9999", { title: "x" })).toBeNull();
  });

  it("deletes by primary key and returns the number of rows removed", async () => {
    expect(await repo.delete(ctx.meta.articles, ["1", "2"])).toBe(2);
    expect(await repo.delete(ctx.meta.articles, [])).toBe(0);
    expect(await repo.delete(ctx.meta.articles, ["abc"])).toBe(0);
    expect((await repo.list(ctx.meta.articles, params())).total).toBe(5);
  });
});

describe("repository.options", () => {
  it("returns value/label pairs in the requested order, limited", async () => {
    const opts = await repo.options(ctx.meta.authors, {
      limit: 2,
      ordering: [{ key: "name", desc: true }],
      toLabel: (row) => String(row.name),
    });
    expect(opts).toEqual([
      { value: "4", label: "dave" },
      { value: "3", label: "carol" },
    ]);
  });
});
