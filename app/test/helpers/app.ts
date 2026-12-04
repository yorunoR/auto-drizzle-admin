import { type AdminConfig, createAdmin } from "../../src/index.js";
import { type SetupResult, setup } from "./db.js";

export const SECRET = "s".repeat(32);

export type TestAdmin = {
  /** リクエストを投げて、Set-Cookie を jar に取り込む。 */
  fetch(path: string, init?: RequestInit): Promise<Response>;
  jar: Map<string, string>;
  close(): void;
  schema: SetupResult["schema"];
  db: SetupResult["db"];
};

/** 1つの admin インスタンスと cookie jar をまとめて扱う。 */
export function makeAdmin(
  over: Partial<AdminConfig> & { register?: (a: ReturnType<typeof createAdmin>) => void } = {},
): TestAdmin {
  const ctx = setup();
  const { register, ...config } = over;
  const admin = createAdmin({
    db: ctx.db,
    dialect: "sqlite",
    basePath: "/admin",
    secret: SECRET,
    auth: {
      verifyCredentials: async (username, password) =>
        username === "admin" && password === "pw" ? { id: "1", name: "Admin" } : null,
    },
    ...config,
  });
  if (register) register(admin);
  else {
    admin.register(ctx.schema.authors, { label: "Authors" });
    admin.register(ctx.schema.articles, { label: "Articles" });
  }
  // 初回アクセスで確定させる (register を後から呼べなくする)。
  void admin.app;

  const jar = new Map<string, string>();
  return {
    jar,
    schema: ctx.schema,
    db: ctx.db,
    async fetch(path, init = {}) {
      const headers = new Headers(init.headers);
      if (jar.size > 0) headers.set("cookie", [...jar].map(([k, v]) => `${k}=${v}`).join("; "));
      const res = await admin.fetch(new Request(`http://localhost${path}`, { ...init, headers }));
      for (const raw of res.headers.getSetCookie()) {
        const [pair = ""] = raw.split(";");
        const eq = pair.indexOf("=");
        if (eq < 0) continue;
        const name = pair.slice(0, eq);
        const value = pair.slice(eq + 1);
        if (value === "") jar.delete(name);
        else jar.set(name, value);
      }
      return res;
    },
    close: () => ctx.close(),
  };
}

/** HTML から hidden の `_csrf` を取り出す。 */
export function csrfOf(html: string): string {
  const m = /name="_csrf" value="([^"]+)"/.exec(html);
  if (!m?.[1]) throw new Error("no _csrf in page");
  return m[1];
}

/** form-urlencoded の本文を組み立てる。 */
export const form = (fields: Record<string, string>): RequestInit => ({
  method: "POST",
  headers: { "content-type": "application/x-www-form-urlencoded", origin: "http://localhost" },
  body: new URLSearchParams(fields).toString(),
});
