import { isLocale } from "../messages.js";
import { writeLocale } from "../request/locale.js";
import { safeNext } from "../request/redirect.js";
import type { AdminContext } from "./context.js";

/**
 * `POST ${prefix}/_lang/` (両モード)。
 * Origin とトークンの検査の後に走り、authGuard が除外するので user は null でもよい。
 * リダイレクト先は `lang` が正しいかどうかに依存しない。
 */
export function langHandler(c: AdminContext): Response {
  const { state, body } = c.var;
  const { prefix, publicOrigin } = state.config;
  const { lang, next } = body ?? {};
  if (isLocale(lang)) writeLocale(c, { prefix, publicOrigin }, lang);
  return c.redirect(safeNext(typeof next === "string" ? next : undefined, prefix), 303);
}
