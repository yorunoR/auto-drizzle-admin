import { Hono } from "hono";
import {
  cookieAttrs,
  deriveCookieKey,
  newCsrfToken,
  newSession,
} from "../../src/request/session.js";

export const SECRET = "x".repeat(32);
export const NOW = 1_700_000_000;

/** 最後の Set-Cookie から cookie 名=値 の部分だけ取り出す。ブラウザも最後のものを採用する。 */
export function cookiePair(res: Response): string {
  const all = res.headers.getSetCookie?.() ?? [];
  const last = all.at(-1);
  if (last === undefined) throw new Error("no set-cookie header");
  return last.split(";")[0] ?? "";
}

/** 1つの Hono アプリで「書く」「読む」「消す」を試せるようにする。 */
export async function makeApp(o: {
  prefix?: string;
  publicOrigin?: string | null;
  maxAgeSec?: number;
  routes?: (app: Hono, key: ArrayBuffer, opts: CookieTestOpts) => void;
}) {
  const prefix = o.prefix ?? "/admin";
  const publicOrigin = o.publicOrigin ?? null;
  const maxAgeSec = o.maxAgeSec ?? 3600;
  const key = await deriveCookieKey(SECRET, "da_session", prefix);
  const opts: CookieTestOpts = { key, prefix, maxAgeSec, publicOrigin };
  const app = new Hono();
  o.routes?.(app, key, opts);
  return { app, key, opts, attrs: cookieAttrs };
}

export type CookieTestOpts = {
  key: ArrayBuffer;
  prefix: string;
  maxAgeSec: number;
  publicOrigin: string | null;
};

export const session = () => newSession({ id: "u1", name: "User" }, NOW);

export { newCsrfToken };
