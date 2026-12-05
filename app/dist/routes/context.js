import { jsx } from "hono/jsx";
import { addFlash, consumeFlash } from "../request/flash.js";
import { canAny } from "../request/permissions.js";
import { ErrorPage } from "../views/error.js";
export const cookieOpts = (c) => {
    const { config } = c.var.state;
    return {
        key: c.var.cookieKeys.session,
        prefix: config.prefix,
        maxAgeSec: config.sessionMaxAgeSec,
        publicOrigin: config.publicOrigin,
    };
};
export const flashOpts = (c) => {
    const { config } = c.var.state;
    return { key: c.var.cookieKeys.flash, prefix: config.prefix, publicOrigin: config.publicOrigin };
};
/** 認証必須のハンドラが呼ぶ。ここで null なら middleware の順序が誤り。 */
export function requireUser(c) {
    const user = c.var.user;
    if (user === null)
        throw new Error("auto-drizzle-admin: no authenticated user");
    return user;
}
/** middleware チェーン内で描くページの共通部分。`trail` は Home の後ろに続く。 */
export function pageChrome(c, title, trail = [], flash = []) {
    const { state, session, user, locale, t } = c.var;
    const { prefix, siteTitle } = state.config;
    const url = new URL(c.req.url);
    return {
        locale,
        t,
        siteTitle: siteTitle ?? t.defaultSiteTitle,
        prefix,
        title,
        user,
        // ログアウトは組み込みログインのときだけ存在する。
        showLogout: state.config.authMode === "builtin" && user !== null,
        csrfToken: session.csrf,
        // `c.req.path` ではなく生のパーセントエンコード済みパス。切替後も同じ URL に戻すため。
        currentUrl: url.pathname + url.search,
        flash,
        breadcrumbs: [{ label: t.home, href: `${prefix}/` }, ...trail],
    };
}
/**
 * middleware チェーンを前提にしないエラーページ。
 * Origin 検査はセッションより前に走るので、そこで起きたエラーには session も user も flash も無い。
 */
function minimalChrome(c, title) {
    const { state, locale, t } = c.var;
    const { prefix, siteTitle } = state.config;
    return {
        locale,
        t,
        siteTitle: siteTitle ?? t.defaultSiteTitle,
        prefix,
        title,
        user: null,
        showLogout: false,
        csrfToken: "",
        currentUrl: null,
        flash: [],
        breadcrumbs: [{ label: t.home, href: `${prefix}/` }],
    };
}
const html = (c, status, page) => c.html(`<!DOCTYPE html>${String(page)}`, status);
/** 同期のエラーページ。flash は消費しない。`minimal` は session と user に触らない。 */
export function errorPage(c, status, message, opts) {
    const title = String(status);
    const chrome = opts?.minimal ? minimalChrome(c, title) : pageChrome(c, title);
    return html(c, status, jsx(ErrorPage, { ...chrome, status, message }));
}
/** モデルの `ordering`。未指定なら主キー降順。 */
export function defaultOrdering(model) {
    return model.ordering.length > 0 ? model.ordering : [{ key: model.meta.pk.key, desc: true }];
}
export function modelOr404(c, slug) {
    const model = c.var.state.models.get(slug);
    // 権限が1つも無いモデルは、存在しない slug と同じ 404 を返す。
    if (model === undefined || !canAny(model, requireUser(c))) {
        return errorPage(c, 404, c.var.t.notFound);
    }
    return model;
}
/**
 * `page` は組み立て済み要素か、消費した flash を受け取る関数。
 * flash を消費するのは 200 / 400 の通常ページだけで、関数形はそこで使う。
 */
export async function renderPage(c, status, page, opts) {
    const wantsFlash = (status === 200 || status === 400) && !opts?.minimal;
    const flash = wantsFlash ? await consumeFlash(c, flashOpts(c)) : [];
    return html(c, status, typeof page === "function" ? page(flash) : page);
}
export async function redirectWithFlash(c, location, msgs) {
    await addFlash(c, flashOpts(c), msgs);
    return c.redirect(location, 303);
}
//# sourceMappingURL=context.js.map