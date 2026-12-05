import type { MiddlewareHandler } from "hono";
import type { Repository } from "../data/repository.js";
import type { AdminState } from "../types.js";
import { type AdminEnv, type AdminVars } from "./context.js";
type Mw = MiddlewareHandler<AdminEnv>;
/** 最初に走る。以降の middleware・ハンドラ・onError が state と repo を読めるようにする。 */
export declare const initVars: (state: AdminState, repo: Repository) => Mw;
/**
 * ポリシーは認証モードだけで決まる。
 * external では form-action を入れない: ホストのセッションが切れた後の POST が
 * ホストのログイン URL (別オリジンのこともある) へリダイレクトされるため。
 */
export declare const buildCsp: (authMode: "builtin" | "external") => string;
export declare const securityHeaders: (csp: string) => Mw;
export declare const sessionMiddleware: (_state: AdminState, getCookieKeys: () => Promise<AdminVars["cookieKeys"]>) => Mw;
export declare const userMiddleware: (state: AdminState) => Mw;
/**
 * 匿名のリクエストをログインへ送る (external で loginUrl が無ければ 401)。
 * トークン検査より前に走るので、ログアウト状態のフォーム POST は 403 ではなくログインへ行く。
 */
export declare const authGuard: Mw;
/**
 * フォーム POST の出所検査 (セッションより前に走る)。
 * publicOrigin を設定している場合、プロキシ背後のリクエストが運ぶのは公開側の Origin なので
 * それを明示する。Sec-Fetch-Site の判定は既定のまま(hono はどちらか通れば許可する)。
 */
export declare const originCheck: (publicOrigin: string | null) => Mw;
/** POST のときだけ: 本文を一度だけ解析してハンドラに渡し、セッションのトークンと照合する。 */
export declare const csrfToken: Mw;
export {};
//# sourceMappingURL=middleware.d.ts.map