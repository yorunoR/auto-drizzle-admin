import { jsx } from "hono/jsx";
import { classifyDbError, isDbError } from "../data/errors.js";
import { rawValues } from "../forms/coerce.js";
import { buildFormGroups, editableFields, } from "../forms/fields.js";
import { validateSubmission } from "../forms/validate.js";
import { toFormValue } from "../forms/widgets.js";
import { can } from "../request/permissions.js";
import { FormPage } from "../views/form.js";
import { defaultOrdering, errorPage, modelOr404, pageChrome, redirectWithFlash, renderPage, requireUser, } from "./context.js";
/** 選択肢がこれを超えたら、外部キーは素の input に落ちる (forms.md)。 */
const FK_CHOICE_LIMIT = 200;
const enc = (pk) => encodeURIComponent(String(pk));
// メッセージのキーで、リクエストの辞書から引く。
const DB_MESSAGES = {
    unique: "dbUnique",
    foreignKey: "dbForeignKey",
    notNull: "dbNotNull",
    other: "dbOther",
};
/** フォームに出得る全 FK 列の選択肢。列あたり `options` クエリ1回。 */
async function loadFkChoices(c, model) {
    const { repo, state } = c.var;
    const user = requireUser(c);
    const choices = new Map();
    const keys = new Set(model.fieldsets.flatMap((fieldset) => fieldset.fields));
    for (const field of model.meta.fields) {
        const slug = field.foreignKey?.slug;
        if (slug === undefined || !keys.has(field.key))
            continue;
        const ref = state.models.get(slug);
        if (ref === undefined)
            continue;
        // 参照先の view 権限が無ければ、そのラベルを漏らしてはいけない (decision 034)。
        if (!can(ref, "view", user)) {
            choices.set(field.key, "noView");
            continue;
        }
        const options = await repo.options(ref.meta, {
            limit: FK_CHOICE_LIMIT + 1,
            ordering: defaultOrdering(ref),
            toLabel: ref.toString,
        });
        choices.set(field.key, options.length > FK_CHOICE_LIMIT ? "tooMany" : options);
    }
    return choices;
}
async function loadGroups(c, model, mode, canChange) {
    const fkChoices = await loadFkChoices(c, model);
    return buildFormGroups({
        model,
        mode,
        canChange,
        prefix: c.var.state.config.prefix,
        fkChoices,
        refSlugOf: (key) => model.meta.fields.find((f) => f.key === key)?.foreignKey?.slug,
    });
}
function renderForm(c, args) {
    const { model, groups, status, title, canSave, values, row, deleteHref } = args;
    const listUrl = `${c.var.state.config.prefix}/${model.slug}/`;
    return renderPage(c, status, (flash) => jsx(FormPage, {
        ...pageChrome(c, title, [{ label: model.label, href: listUrl }, { label: title }], flash),
        groups,
        values,
        fieldErrors: args.fieldErrors ?? {},
        formErrors: args.formErrors ?? [],
        canSave,
        timeZone: c.var.state.config.timeZone,
        ...(deleteHref === undefined ? {} : { deleteHref }),
        ...(row === undefined ? {} : { displayRow: row }),
    }));
}
/**
 * add と change が共有する手順 1-6。保存できた行、または描き直すエラーを返す。
 * 行が `null` のときは `update` が何も見つけなかった (読み込み後に消えた)。
 */
async function save(c, model, mode, groups, pk) {
    const { repo, state, t } = c.var;
    const fields = editableFields(groups);
    const body = c.var.body ?? {};
    const validated = await validateSubmission({
        model,
        fields,
        body,
        mode,
        timeZone: state.config.timeZone,
        t,
    });
    if (!validated.ok)
        return validated;
    const failure = (message) => ({
        values: rawValues(fields, body),
        fieldErrors: {},
        formErrors: [message],
    });
    const ctx = { mode, user: requireUser(c), db: state.config.db };
    let data = validated.data;
    if (model.hooks.beforeSave !== undefined) {
        try {
            data = await model.hooks.beforeSave(data, ctx);
        }
        catch {
            // メッセージは決して出さない (decision 013 item 10)。
            return failure(t.hookFailed);
        }
    }
    let row;
    try {
        row =
            pk === null ? await repo.create(model.meta, data) : await repo.update(model.meta, pk, data);
    }
    catch (err) {
        // DB エラーでないものは実装の誤りなので onError へ送る。
        if (!isDbError(err))
            throw err;
        return failure(t[DB_MESSAGES[classifyDbError(err)]]);
    }
    if (row === null)
        return { row, afterSaveFailed: false };
    let afterSaveFailed = false;
    try {
        await model.hooks.afterSave?.(row, ctx);
    }
    catch {
        afterSaveFailed = true;
    }
    return { row, afterSaveFailed };
}
const isFailure = (r) => "values" in r;
/** 保存成功後の 303。行き先は押されたボタンで決まる。 */
function redirectAfterSave(c, model, mode, row, afterSaveFailed) {
    const base = `${c.var.state.config.prefix}/${model.slug}/`;
    const body = c.var.body ?? {};
    const { t } = c.var;
    const label = model.toString(row);
    const success = mode === "add" ? t.added(label) : t.changed(label);
    const changeUrl = `${base}${enc(row[model.meta.pk.key])}/change/`;
    let location = base;
    if (mode === "add") {
        if ("_addanother" in body)
            location = `${base}add/`;
        else if ("_continue" in body)
            location = changeUrl;
    }
    else if ("_continue" in body) {
        location = changeUrl;
    }
    else if ("_addanother" in body) {
        location = `${base}add/`;
    }
    return redirectWithFlash(c, location, [
        { level: "success", text: success },
        ...(afterSaveFailed ? [{ level: "warning", text: t.afterSaveFailed }] : []),
    ]);
}
/** `GET|POST ${prefix}/:model/add/` */
export async function addHandler(c) {
    const found = modelOr404(c, c.req.param("model") ?? "");
    if (found instanceof Response)
        return found;
    const model = found;
    const user = requireUser(c);
    const { t } = c.var;
    if (!can(model, "add", user))
        return errorPage(c, 403, t.forbidden);
    const groups = await loadGroups(c, model, "add", true);
    const title = `${t.add}: ${model.label}`;
    const page = { model, groups, title, canSave: true };
    if (c.req.method !== "POST")
        return renderForm(c, { ...page, status: 200, values: {} });
    const result = await save(c, model, "add", groups, null);
    if (isFailure(result))
        return renderForm(c, { ...page, status: 400, ...result });
    // `create` は必ず行を返す。
    return redirectAfterSave(c, model, "add", result.row, result.afterSaveFailed);
}
/** `GET|POST ${prefix}/:model/:pk/change/` (GET は `view`、POST は `change` を要する) */
export async function changeHandler(c) {
    const found = modelOr404(c, c.req.param("model") ?? "");
    if (found instanceof Response)
        return found;
    const model = found;
    const user = requireUser(c);
    const { t } = c.var;
    const isPost = c.req.method === "POST";
    if (!can(model, isPost ? "change" : "view", user))
        return errorPage(c, 403, t.forbidden);
    const pk = c.req.param("pk") ?? "";
    const row = await c.var.repo.get(model.meta, pk);
    if (row === null)
        return errorPage(c, 404, t.notFound);
    const { prefix, timeZone } = c.var.state.config;
    const canChange = can(model, "change", user);
    const groups = await loadGroups(c, model, "change", canChange);
    const title = `${t.change}: ${model.toString(row)}`;
    const page = {
        model,
        groups,
        title,
        canSave: canChange,
        row,
        ...(can(model, "delete", user)
            ? { deleteHref: `${prefix}/${model.slug}/${enc(row[model.meta.pk.key])}/delete/` }
            : {}),
    };
    if (!isPost) {
        const values = {};
        for (const field of editableFields(groups)) {
            values[field.key] = toFormValue(field, row[field.key], timeZone);
        }
        return renderForm(c, { ...page, status: 200, values });
    }
    const result = await save(c, model, "change", groups, pk);
    if (isFailure(result))
        return renderForm(c, { ...page, status: 400, ...result });
    if (result.row === null)
        return errorPage(c, 404, t.notFound);
    return redirectAfterSave(c, model, "change", result.row, result.afterSaveFailed);
}
//# sourceMappingURL=form.js.map