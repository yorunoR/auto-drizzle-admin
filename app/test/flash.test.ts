import { Hono } from "hono";
import { setSignedCookie } from "hono/cookie";
import { describe, expect, it } from "vitest";
import { addFlash, consumeFlash, FLASH_COOKIE } from "../src/request/flash.js";
import { cookieAttrs, deriveCookieKey } from "../src/request/session.js";
import { cookiePair, SECRET } from "./helpers/request.js";

const PREFIX = "/admin";

async function harness(publicOrigin: string | null = null) {
  const key = await deriveCookieKey(SECRET, FLASH_COOKIE, PREFIX);
  const opts = { key, prefix: PREFIX, publicOrigin };
  const app = new Hono();
  app.get("/admin/add", async (c) => {
    await addFlash(c, opts, [{ level: "success", text: "saved" }]);
    return c.text("ok");
  });
  app.get("/admin/add-two", async (c) => {
    await addFlash(c, opts, [{ level: "success", text: "saved" }]);
    await addFlash(c, opts, [{ level: "warning", text: "again" }]);
    return c.text("ok");
  });
  app.get("/admin/garbage", async (c) => {
    await setSignedCookie(c, FLASH_COOKIE, "not json", key, cookieAttrs(c, PREFIX, publicOrigin));
    return c.text("ok");
  });
  app.get("/admin/bad-shape", async (c) => {
    await setSignedCookie(
      c,
      FLASH_COOKIE,
      '[{"level":"nope","text":"x"}]',
      key,
      cookieAttrs(c, PREFIX, publicOrigin),
    );
    return c.text("ok");
  });
  app.get("/admin/consume", async (c) => c.json(await consumeFlash(c, opts)));
  return app;
}

const consume = async (app: Hono, cookie?: string) => {
  const res = await app.request("http://localhost/admin/consume", {
    headers: cookie ? { cookie } : {},
  });
  return { body: (await res.json()) as unknown, header: res.headers.get("set-cookie") ?? "" };
};

describe("flash messages", () => {
  it("round-trips a message and deletes the cookie on read", async () => {
    const app = await harness();
    const pair = cookiePair(await app.request("http://localhost/admin/add"));

    const first = await consume(app, pair);
    expect(first.body).toEqual([{ level: "success", text: "saved" }]);
    expect(first.header).toContain("Max-Age=0");
    expect(first.header).toContain(`Path=${PREFIX}`);
  });

  it("returns nothing when no cookie is present", async () => {
    const app = await harness();
    const { body } = await consume(app);
    expect(body).toEqual([]);
  });

  it("accumulates several adds within one response", async () => {
    const app = await harness();
    const pair = cookiePair(await app.request("http://localhost/admin/add-two"));
    const { body } = await consume(app, pair);
    expect(body).toEqual([
      { level: "success", text: "saved" },
      { level: "warning", text: "again" },
    ]);
  });

  it("ignores a tampered cookie", async () => {
    const app = await harness();
    const { body } = await consume(app, `${FLASH_COOKIE}=abc.def`);
    expect(body).toEqual([]);
  });

  it("ignores a correctly signed cookie with unparsable or invalid content", async () => {
    const app = await harness();
    const garbage = cookiePair(await app.request("http://localhost/admin/garbage"));
    expect((await consume(app, garbage)).body).toEqual([]);

    const badShape = cookiePair(await app.request("http://localhost/admin/bad-shape"));
    expect((await consume(app, badShape)).body).toEqual([]);
  });

  it("expires the cookie after 60 seconds", async () => {
    const app = await harness();
    const res = await app.request("http://localhost/admin/add");
    expect(res.headers.get("set-cookie")).toContain("Max-Age=60");
  });
});
