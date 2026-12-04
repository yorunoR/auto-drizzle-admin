import { describe, expect, it } from "vitest";
import { SELECT_ALL_SCRIPT, SELECT_ALL_SCRIPT_SHA256 } from "../src/static/select-all.js";
import { csrfOf, form, makeAdmin } from "./helpers/app.js";

const CSP_BUILTIN = [
  "default-src 'none'",
  `script-src 'sha256-${SELECT_ALL_SCRIPT_SHA256}'`,
  "style-src 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "base-uri 'none'",
].join("; ");

/** ログインまで済ませた admin。認証ガードより後ろの挙動を試すときに使う。 */
async function signedIn() {
  const a = makeAdmin();
  const csrf = csrfOf(await (await a.fetch("/admin/login/")).text());
  const res = await a.fetch(
    "/admin/login/",
    form({ _csrf: csrf, username: "admin", password: "pw" }),
  );
  if (res.status !== 303) throw new Error(`login failed: ${res.status}`);
  return a;
}

describe("select-all script", () => {
  it("has a CSP hash that matches its source", async () => {
    const { createHash } = await import("node:crypto");
    const hash = createHash("sha256").update(SELECT_ALL_SCRIPT, "utf8").digest("base64");
    expect(hash).toBe(SELECT_ALL_SCRIPT_SHA256);
  });

  it("contains no character that Hono's JSX escaping would rewrite", () => {
    expect(SELECT_ALL_SCRIPT).not.toMatch(/[&<>"']/);
  });
});

describe("security headers", () => {
  it("sets the fixed headers on a normal page", async () => {
    const a = makeAdmin();
    const res = await a.fetch("/admin/login/");
    expect(res.headers.get("x-frame-options")).toBe("DENY");
    expect(res.headers.get("referrer-policy")).toBe("same-origin");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(res.headers.get("content-security-policy")).toBe(CSP_BUILTIN);
    expect(res.headers.get("cache-control")).toBe("no-store");
    a.close();
  });

  it("sets them on error pages too", async () => {
    const a = await signedIn();
    const res = await a.fetch("/admin/nope/");
    expect(res.status).toBe(404);
    expect(res.headers.get("x-frame-options")).toBe("DENY");
    expect(res.headers.get("content-security-policy")).toBe(CSP_BUILTIN);
    a.close();
  });

  it("drops form-action in external auth mode", async () => {
    const a = makeAdmin({ auth: { getUser: async () => ({ id: "1", name: "U" }) } });
    const res = await a.fetch("/admin/");
    expect(res.headers.get("content-security-policy")).not.toContain("form-action");
    expect(res.headers.get("content-security-policy")).toContain("frame-ancestors 'none'");
    a.close();
  });
});

describe("static css", () => {
  it("serves the stylesheet with a long cache and without a session cookie", async () => {
    const a = makeAdmin();
    const res = await a.fetch("/admin/static/admin.css");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("text/css; charset=utf-8");
    expect(res.headers.get("cache-control")).toBe("public, max-age=31536000, immutable");
    expect(res.headers.getSetCookie()).toEqual([]);
    expect((await res.text()).length).toBeGreaterThan(100);
    a.close();
  });

  it("serves it without authentication", async () => {
    const a = makeAdmin();
    const res = await a.fetch("/admin/static/admin.css");
    expect(res.status).toBe(200);
    a.close();
  });
});

describe("routing", () => {
  it("redirects a missing trailing slash with 301, keeping the query", async () => {
    const a = await signedIn();
    const res = await a.fetch("/admin/users?q=1");
    expect(res.status).toBe(301);
    expect(res.headers.get("location")).toBe("/admin/users/?q=1");
    a.close();
  });

  it("answers 404 for an unknown page", async () => {
    const a = await signedIn();
    const res = await a.fetch("/admin/nope/");
    expect(res.status).toBe(404);
    expect(await res.text()).toContain("Page not found.");
    a.close();
  });
});

describe("auth guard: builtin", () => {
  it("sends an anonymous GET to the login page with next", async () => {
    const a = makeAdmin();
    const res = await a.fetch("/admin/");
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe("/admin/login/?next=%2Fadmin%2F");
    a.close();
  });

  it("sends an anonymous POST to the dashboard target, not the POST path", async () => {
    const a = makeAdmin();
    const res = await a.fetch("/admin/somewhere/", form({ a: "1" }));
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe("/admin/login/?next=%2Fadmin%2F");
    a.close();
  });

  it("keeps the requested path for a GET", async () => {
    const a = makeAdmin();
    const res = await a.fetch("/admin/users/?p=2");
    expect(res.headers.get("location")).toBe("/admin/login/?next=%2Fadmin%2Fusers%2F%3Fp%3D2");
    a.close();
  });

  it("lets the login page through", async () => {
    const a = makeAdmin();
    expect((await a.fetch("/admin/login/")).status).toBe(200);
    a.close();
  });
});

describe("auth guard: external", () => {
  it("answers 401 without a login URL", async () => {
    const a = makeAdmin({ auth: { getUser: async () => null } });
    const res = await a.fetch("/admin/");
    expect(res.status).toBe(401);
    expect(await res.text()).toContain("You need to log in.");
    a.close();
  });

  it("redirects to the login URL when configured", async () => {
    const a = makeAdmin({
      auth: { getUser: async () => null, loginUrl: "https://sso.example/login" },
    });
    const res = await a.fetch("/admin/");
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe("https://sso.example/login?next=%2Fadmin%2F");
    a.close();
  });

  it("serves the dashboard to a signed-in user and has no login route", async () => {
    const a = makeAdmin({ auth: { getUser: async () => ({ id: "1", name: "Sso" }) } });
    expect((await a.fetch("/admin/")).status).toBe(200);
    expect((await a.fetch("/admin/login/")).status).toBe(404);
    a.close();
  });
});

describe("login", () => {
  it("renders the form with a CSRF token and the language switch", async () => {
    const a = makeAdmin();
    const html = await (await a.fetch("/admin/login/")).text();
    expect(html).toContain('name="username"');
    expect(html).toContain('name="password"');
    expect(html).toContain('name="_csrf"');
    expect(html).toContain("English");
    expect(html).toContain("日本語");
    a.close();
  });

  it("logs in and redirects to the dashboard with a fresh session", async () => {
    const a = makeAdmin();
    const csrf = csrfOf(await (await a.fetch("/admin/login/")).text());
    const before = a.jar.get("da_session");

    const res = await a.fetch(
      "/admin/login/",
      form({ _csrf: csrf, username: "admin", password: "pw", next: "" }),
    );
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("/admin/");
    expect(a.jar.get("da_session")).not.toBe(before);

    const home = await a.fetch("/admin/");
    expect(home.status).toBe(200);
    expect(await home.text()).toContain("Authors");
    a.close();
  });

  it("rejects wrong credentials with 400 and the error message", async () => {
    const a = makeAdmin();
    const csrf = csrfOf(await (await a.fetch("/admin/login/")).text());
    const res = await a.fetch(
      "/admin/login/",
      form({ _csrf: csrf, username: "admin", password: "nope" }),
    );
    expect(res.status).toBe(400);
    expect(await res.text()).toContain("Please enter a correct username and password.");
    a.close();
  });

  it("rejects a POST without the CSRF token", async () => {
    const a = makeAdmin();
    const res = await a.fetch("/admin/login/", form({ username: "admin", password: "pw" }));
    expect(res.status).toBe(403);
    a.close();
  });

  it("ignores a next target outside the admin", async () => {
    const a = makeAdmin();
    const csrf = csrfOf(await (await a.fetch("/admin/login/")).text());
    const res = await a.fetch(
      "/admin/login/",
      form({ _csrf: csrf, username: "admin", password: "pw", next: "https://evil.example/" }),
    );
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("/admin/");
    a.close();
  });

  it("logs out and clears the session cookie", async () => {
    const a = makeAdmin();
    const csrf = csrfOf(await (await a.fetch("/admin/login/")).text());
    await a.fetch("/admin/login/", form({ _csrf: csrf, username: "admin", password: "pw" }));
    const home = await (await a.fetch("/admin/")).text();
    const token = csrfOf(home);

    const res = await a.fetch("/admin/logout/", form({ _csrf: token }));
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("/admin/login/");
    expect((await a.fetch("/admin/")).status).toBe(302);
    a.close();
  });
});

describe("language switch", () => {
  it("stores the choice and renders the next page in it", async () => {
    const a = makeAdmin();
    const csrf = csrfOf(await (await a.fetch("/admin/login/")).text());

    const res = await a.fetch(
      "/admin/_lang/",
      form({ _csrf: csrf, lang: "ja", next: "/admin/login/" }),
    );
    expect(res.status).toBe(303);
    expect(a.jar.get("da_lang")).toBe("ja");

    const html = await (await a.fetch("/admin/login/")).text();
    expect(html).toContain("ログイン");
    expect(html).toContain('<html lang="ja">');
    a.close();
  });

  it("works without logging in", async () => {
    const a = makeAdmin();
    const csrf = csrfOf(await (await a.fetch("/admin/login/")).text());
    const res = await a.fetch(
      "/admin/_lang/",
      form({ _csrf: csrf, lang: "ja", next: "/admin/login/" }),
    );
    expect(res.status).toBe(303);
    a.close();
  });

  it("ignores an unsupported language but still redirects", async () => {
    const a = makeAdmin();
    const csrf = csrfOf(await (await a.fetch("/admin/login/")).text());
    const res = await a.fetch("/admin/_lang/", form({ _csrf: csrf, lang: "fr", next: "/admin/" }));
    expect(res.status).toBe(303);
    expect(a.jar.get("da_lang")).toBeUndefined();
    a.close();
  });
});
