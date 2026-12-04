import { Hono } from "hono";
import { describe, expect, it } from "vitest";
import { tokensEqual } from "../src/request/csrf.js";
import { originCheck } from "../src/routes/middleware.js";

const form = { "content-type": "application/x-www-form-urlencoded" };

const appWith = (publicOrigin: string | null) => {
  const app = new Hono();
  app.use("*", originCheck(publicOrigin));
  app.get("/p", (c) => c.text("ok"));
  app.post("/p", (c) => c.text("ok"));
  return app;
};

describe("tokensEqual", () => {
  it("compares equal strings and rejects different ones", () => {
    expect(tokensEqual("abc", "abc")).toBe(true);
    expect(tokensEqual("abc", "abd")).toBe(false);
    expect(tokensEqual("abc", "ab")).toBe(false);
    expect(tokensEqual("", "")).toBe(true);
  });
});

describe("originCheck", () => {
  it("allows a form POST whose Origin matches the request URL", async () => {
    const res = await appWith(null).request("http://localhost/p", {
      method: "POST",
      headers: { ...form, origin: "http://localhost" },
    });
    expect(res.status).toBe(200);
  });

  it("rejects a form POST from another origin", async () => {
    const res = await appWith(null).request("http://localhost/p", {
      method: "POST",
      headers: { ...form, origin: "http://evil.example" },
    });
    expect(res.status).toBe(403);
  });

  it("rejects a form POST with neither Origin nor Sec-Fetch-Site", async () => {
    const res = await appWith(null).request("http://localhost/p", {
      method: "POST",
      headers: form,
    });
    expect(res.status).toBe(403);
  });

  it("accepts Sec-Fetch-Site: same-origin without an Origin", async () => {
    const res = await appWith(null).request("http://localhost/p", {
      method: "POST",
      headers: { ...form, "sec-fetch-site": "same-origin" },
    });
    expect(res.status).toBe(200);
  });

  it("rejects cross-site even when an Origin is present", async () => {
    const res = await appWith(null).request("http://localhost/p", {
      method: "POST",
      headers: { ...form, origin: "http://evil.example", "sec-fetch-site": "cross-site" },
    });
    expect(res.status).toBe(403);
  });

  it("skips the Origin check for other content types", async () => {
    const res = await appWith(null).request("http://localhost/p", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "http://evil.example" },
    });
    expect(res.status).toBe(200);
  });

  it("always allows safe methods", async () => {
    const res = await appWith(null).request("http://localhost/p", {
      headers: { origin: "http://evil.example" },
    });
    expect(res.status).toBe(200);
  });

  it("pins the configured public origin instead of the request URL", async () => {
    const app = appWith("https://admin.example");

    const ok = await app.request("http://internal:3000/p", {
      method: "POST",
      headers: { ...form, origin: "https://admin.example" },
    });
    expect(ok.status).toBe(200);

    const internal = await app.request("http://internal:3000/p", {
      method: "POST",
      headers: { ...form, origin: "http://internal:3000" },
    });
    expect(internal.status).toBe(403);
  });
});
