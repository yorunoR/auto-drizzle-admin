import { jsx } from "hono/jsx";
import { classifyDbError, isDbError } from "../data/errors.js";
import { can } from "../request/permissions.js";
import { DeletePage } from "../views/delete.js";
import { errorPage, modelOr404, pageChrome, redirectWithFlash, renderPage, requireUser, } from "./context.js";
const enc = (pk) => encodeURIComponent(String(pk));
/** `GET|POST ${prefix}/:model/:pk/delete/` */
export async function deleteHandler(c) {
    const found = modelOr404(c, c.req.param("model") ?? "");
    if (found instanceof Response)
        return found;
    const model = found;
    const user = requireUser(c);
    const { repo, state, t } = c.var;
    if (!can(model, "delete", user))
        return errorPage(c, 403, t.forbidden);
    const pk = c.req.param("pk") ?? "";
    const row = await repo.get(model.meta, pk);
    if (row === null)
        return errorPage(c, 404, t.notFound);
    const listUrl = `${state.config.prefix}/${model.slug}/`;
    const label = model.toString(row);
    if (c.req.method !== "POST") {
        const cancelHref = `${listUrl}${enc(row[model.meta.pk.key])}/change/`;
        const title = `${t.delete}: ${label}`;
        return renderPage(c, 200, (flash) => jsx(DeletePage, {
            ...pageChrome(c, title, [{ label: model.label, href: listUrl }, { label: title }], flash),
            modelLabel: model.label,
            objectLabel: label,
            cancelHref,
        }));
    }
    const ctx = { mode: "delete", user, db: state.config.db };
    try {
        await model.hooks.beforeDelete?.(row, ctx);
    }
    catch {
        // メッセージは決して出さない (decision 013 item 10)。
        return redirectWithFlash(c, listUrl, [{ level: "error", text: t.hookFailed }]);
    }
    let n;
    try {
        n = await repo.delete(model.meta, [pk]);
    }
    catch (err) {
        // DB エラーでないものは実装の誤りなので onError へ送る。
        if (!isDbError(err))
            throw err;
        const text = classifyDbError(err) === "foreignKey" ? t.dbForeignKey : t.dbOther;
        return redirectWithFlash(c, listUrl, [{ level: "error", text }]);
    }
    // 0 行: 参照と削除の間に、行が消えていた。
    return redirectWithFlash(c, listUrl, n > 0
        ? [{ level: "success", text: t.deleted(label) }]
        : [{ level: "warning", text: t.alreadyDeleted(label) }]);
}
//# sourceMappingURL=delete.js.map