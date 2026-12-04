import { jsx } from "hono/jsx";
import { loginRedirectUrl, safeNext } from "../request/redirect.js";
import { clearSession, newSession, writeSession } from "../request/session.js";
import { LoginPage } from "../views/login.js";
import { type AdminContext, cookieOpts, pageChrome, renderPage } from "./context.js";

const asString = (v: unknown): string => (typeof v === "string" ? v : "");

/** `GET|POST ${prefix}/login/` (組み込みモードのみ。external ではこのルートを登録しない)。 */
export async function loginHandler(c: AdminContext): Promise<Response> {
  const { state, user, t } = c.var;
  const { prefix, auth } = state.config;

  if (c.req.method !== "POST") {
    const next = c.req.query("next");
    if (user !== null) return c.redirect(safeNext(next, prefix), 302);
    return renderLogin(c, { next: next ?? "", username: "" });
  }

  const body = c.var.body ?? {};
  const username = asString(body.username);
  const password = asString(body.password);
  const next = asString(body.next);
  // 組み込みモードでは verifyCredentials の存在が createAdmin で保証されている。
  const verified = await auth.verifyCredentials?.(username, password);
  if (verified == null) return renderLogin(c, { next, username, error: t.loginFailed });

  // ログイン成功時は必ず新しいセッション (新しい CSRF トークン) を発行する。
  // ログイン前のトークンを使い回せないようにするため。
  await writeSession(
    c,
    cookieOpts(c),
    newSession({ id: verified.id, name: verified.name }, Math.floor(Date.now() / 1000)),
  );
  return c.redirect(safeNext(next, prefix), 303);
}

function renderLogin(
  c: AdminContext,
  props: { next: string; username: string; error?: string },
): Promise<Response> {
  const { prefix } = c.var.state.config;
  // hidden フィールドに描き戻すので、検証済みの行き先しか載せない。
  const next = props.next === "" ? "" : safeNext(props.next, prefix);
  return renderPage(c, props.error === undefined ? 200 : 400, (flash) =>
    jsx(LoginPage, {
      ...pageChrome(c, c.var.t.login, [], flash),
      // ログイン画面で言語を切り替えても、ログイン後の行き先を保つ。
      currentUrl: loginRedirectUrl(prefix, next),
      ...props,
      next,
    }),
  );
}

/** `POST ${prefix}/logout/` (組み込みモードのみ)。 */
export function logoutHandler(c: AdminContext): Response {
  const { state } = c.var;
  clearSession(c, cookieOpts(c));
  return c.redirect(`${state.config.prefix}/login/`, 303);
}
