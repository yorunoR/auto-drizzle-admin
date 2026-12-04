import { Hono } from "hono";
import { describe, expect, it } from "vitest";
import { LOCALE_COOKIE, readLocale, writeLocale } from "../src/request/locale.js";

const PREFIX = "/admin";

const app = () => {
  const a = new Hono();
  a.get("/read", (c) => c.text(readLocale(c)));
  a.get("/write/:locale", (c) => {
    writeLocale(c, { prefix: PREFIX, publicOrigin: null }, c.req.param("locale") as "en" | "ja");
    return c.text("ok");
  });
  return a;
};

const readWith = async (cookie?: string) => {
  const res = await app().request("http://localhost/read", {
    headers: cookie ? { cookie } : {},
  });
  return res.text();
};

describe("locale cookie", () => {
  it("defaults to English", async () => {
    expect(await readWith()).toBe("en");
  });

  it("reads a supported value", async () => {
    expect(await readWith(`${LOCALE_COOKIE}=ja`)).toBe("ja");
    expect(await readWith(`${LOCALE_COOKIE}=en`)).toBe("en");
  });

  it("ignores anything else", async () => {
    expect(await readWith(`${LOCALE_COOKIE}=fr`)).toBe("en");
    expect(await readWith(`${LOCALE_COOKIE}=`)).toBe("en");
  });

  it("writes a one-year cookie with the session attributes", async () => {
    const res = await app().request("http://localhost/write/ja");
    const header = res.headers.get("set-cookie") ?? "";
    expect(header).toContain(`${LOCALE_COOKIE}=ja`);
    expect(header).toContain("Max-Age=31536000");
    expect(header).toContain(`Path=${PREFIX}`);
    expect(header).toContain("HttpOnly");
    expect(header).toContain("SameSite=Lax");
  });
});
