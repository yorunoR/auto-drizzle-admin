import type { Context } from "hono";
import { type JSXNode } from "hono/jsx";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import type { Repository } from "../data/repository.js";
import type { Locale, Messages } from "../messages.js";
import { type FlashMessage, type FlashOpts } from "../request/flash.js";
import type { CookieOpts, Session } from "../request/session.js";
import type { AdminState, AdminUser, FormBody, ResolvedModel } from "../types.js";
import type { PageChrome } from "../views/layout.js";
export interface AdminVars {
    state: AdminState;
    repo: Repository;
    /** セッション middleware の後は必ず入っている (匿名でも)。 */
    session: Session;
    /** builtin は `session.u`、external は `await getUser(c.req.raw)`。 */
    user: AdminUser | null;
    /** cookie ごと・prefix ごとに導出した署名鍵。セッション middleware が最初に入れる。 */
    cookieKeys: {
        session: ArrayBuffer;
        flash: ArrayBuffer;
    };
    /** csrfToken middleware が POST のときだけ一度だけ解析した本文。 */
    body: FormBody | null;
    /** `da_lang` cookie 由来。最初に入れるので、最小限のエラーページにも言語がある。 */
    locale: Locale;
    /** `locale` の辞書。ハンドラ・ビュー・フォーム関数が出す文字はここから取る。 */
    t: Messages;
}
export type AdminEnv = {
    Variables: AdminVars;
};
export type AdminContext = Context<AdminEnv>;
export declare const cookieOpts: (c: AdminContext) => CookieOpts;
export declare const flashOpts: (c: AdminContext) => FlashOpts;
/** 認証必須のハンドラが呼ぶ。ここで null なら middleware の順序が誤り。 */
export declare function requireUser(c: AdminContext): AdminUser;
/** middleware チェーン内で描くページの共通部分。`trail` は Home の後ろに続く。 */
export declare function pageChrome(c: AdminContext, title: string, trail?: PageChrome["breadcrumbs"], flash?: FlashMessage[]): PageChrome;
/** 同期のエラーページ。flash は消費しない。`minimal` は session と user に触らない。 */
export declare function errorPage(c: AdminContext, status: ContentfulStatusCode, message: string, opts?: {
    minimal?: boolean;
}): Response;
/** モデルの `ordering`。未指定なら主キー降順。 */
export declare function defaultOrdering(model: ResolvedModel): ResolvedModel["ordering"];
export declare function modelOr404(c: AdminContext, slug: string): ResolvedModel | Response;
/**
 * `page` は組み立て済み要素か、消費した flash を受け取る関数。
 * flash を消費するのは 200 / 400 の通常ページだけで、関数形はそこで使う。
 */
export declare function renderPage(c: AdminContext, status: 200 | 400 | 401 | 403 | 404 | 500, page: JSXNode | ((flash: FlashMessage[]) => JSXNode), opts?: {
    minimal?: boolean;
}): Promise<Response>;
export declare function redirectWithFlash(c: AdminContext, location: string, msgs: FlashMessage[]): Promise<Response>;
//# sourceMappingURL=context.d.ts.map