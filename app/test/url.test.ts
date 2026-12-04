import { describe, expect, it } from "vitest";
import { sortHref, withQuery } from "../src/views/url.js";

const base = "/admin/authors/";
const params = (s: string) => new URLSearchParams(s);

describe("withQuery", () => {
  it("adds a parameter to an empty query", () => {
    expect(withQuery(base, params(""), { q: "a" })).toBe("/admin/authors/?q=a");
  });

  it("keeps the other parameters", () => {
    expect(withQuery(base, params("q=a&o=name"), { p: "2" })).toBe(
      "/admin/authors/?q=a&o=name&p=2",
    );
  });

  it("deletes a parameter when the value is null", () => {
    expect(withQuery(base, params("q=a&o=name"), { o: null })).toBe("/admin/authors/?q=a");
  });

  it("returns the bare base when nothing is left", () => {
    expect(withQuery(base, params("q=a"), { q: null })).toBe(base);
  });

  it("drops p whenever anything but p changes", () => {
    expect(withQuery(base, params("q=a&p=3"), { o: "name" })).toBe("/admin/authors/?q=a&o=name");
    expect(withQuery(base, params("q=a&p=3"), { q: "b" })).toBe("/admin/authors/?q=b");
    expect(withQuery(base, params("p=3"), { f_active: "1" })).toBe("/admin/authors/?f_active=1");
  });

  it("keeps p when p is the only change", () => {
    expect(withQuery(base, params("q=a&p=3"), { p: "4" })).toBe("/admin/authors/?q=a&p=4");
  });
});

describe("sortHref", () => {
  it("cycles none -> asc -> desc -> none", () => {
    expect(sortHref(base, params(""), "name", "none")).toBe("/admin/authors/?o=name");
    expect(sortHref(base, params("o=name"), "name", "asc")).toBe("/admin/authors/?o=-name");
    expect(sortHref(base, params("o=-name"), "name", "desc")).toBe(base);
  });

  it("replaces a different sort key", () => {
    expect(sortHref(base, params("o=id"), "name", "none")).toBe("/admin/authors/?o=name");
  });

  it("keeps q and f_* but drops p", () => {
    expect(sortHref(base, params("q=a&f_active=1&p=2"), "name", "none")).toBe(
      "/admin/authors/?q=a&f_active=1&o=name",
    );
  });
});
