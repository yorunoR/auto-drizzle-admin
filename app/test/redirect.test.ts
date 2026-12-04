import { describe, expect, it } from "vitest";
import { externalLoginUrl, loginRedirectUrl, safeNext } from "../src/request/redirect.js";

const PREFIX = "/admin";
const FALLBACK = "/admin/";

describe("safeNext", () => {
  it("keeps a path inside the prefix, with its query", () => {
    expect(safeNext("/admin/users/", PREFIX)).toBe("/admin/users/");
    expect(safeNext("/admin/users/?p=2", PREFIX)).toBe("/admin/users/?p=2");
    expect(safeNext("/admin/a%20b", PREFIX)).toBe("/admin/a%20b");
    expect(safeNext("/admin/users?x=1#frag", PREFIX)).toBe("/admin/users?x=1");
  });

  it("falls back for anything outside the prefix", () => {
    expect(safeNext(undefined, PREFIX)).toBe(FALLBACK);
    expect(safeNext(null, PREFIX)).toBe(FALLBACK);
    expect(safeNext("", PREFIX)).toBe(FALLBACK);
    expect(safeNext("admin", PREFIX)).toBe(FALLBACK);
    expect(safeNext("/other/", PREFIX)).toBe(FALLBACK);
    expect(safeNext("/adminx/", PREFIX)).toBe(FALLBACK);
  });

  it("rejects protocol-relative, absolute and duplicate-slash targets", () => {
    expect(safeNext("//evil.example/x", PREFIX)).toBe(FALLBACK);
    expect(safeNext("https://evil.example/", PREFIX)).toBe(FALLBACK);
    expect(safeNext("/admin//x", PREFIX)).toBe(FALLBACK);
  });

  it("rejects traversal and normalizes a literal dot segment safely", () => {
    expect(safeNext("/admin/../secret", PREFIX)).toBe(FALLBACK);
    // URL 正規化が %2e%2e を解決して prefix の外に出るため、結果として拒否される。
    expect(safeNext("/admin/%2e%2e/secret", PREFIX)).toBe(FALLBACK);
    expect(safeNext("/admin/%2E%2E/secret", PREFIX)).toBe(FALLBACK);
    // 単一の "." は URL 正規化で畳まれ、prefix 内に留まるので許可される。
    expect(safeNext("/admin/./x", PREFIX)).toBe("/admin/x");
  });

  it("rejects control characters, whitespace and backslashes", () => {
    expect(safeNext("/admin/a\tb", PREFIX)).toBe(FALLBACK);
    expect(safeNext("/admin/a\nb", PREFIX)).toBe(FALLBACK);
    expect(safeNext("/admin/a b", PREFIX)).toBe(FALLBACK);
    expect(safeNext("/admin/a\\b", PREFIX)).toBe(FALLBACK);
    expect(safeNext("/admin/%00", PREFIX)).toBe(FALLBACK);
  });

  it("rejects a malformed percent escape", () => {
    expect(safeNext("/admin/%zz", PREFIX)).toBe(FALLBACK);
  });

  it("works for an admin mounted at the root", () => {
    expect(safeNext("/users/", "")).toBe("/users/");
    expect(safeNext(undefined, "")).toBe("/");
  });
});

describe("login URLs", () => {
  it("builds the built-in login URL with an encoded next", () => {
    expect(loginRedirectUrl(PREFIX, "/admin/users/?p=2")).toBe(
      "/admin/login/?next=%2Fadmin%2Fusers%2F%3Fp%3D2",
    );
  });

  it("appends next to an external login URL, respecting an existing query", () => {
    expect(externalLoginUrl("https://sso.example/login", "/admin/")).toBe(
      "https://sso.example/login?next=%2Fadmin%2F",
    );
    expect(externalLoginUrl("https://sso.example/login?tenant=a", "/admin/")).toBe(
      "https://sso.example/login?tenant=a&next=%2Fadmin%2F",
    );
  });
});
