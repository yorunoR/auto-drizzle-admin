const NONE = [];
/**
 * `options.widgets` で上書きできる widget。列の種類ごとに許可されたものだけ。
 * 上から順に評価するので、外部キーを kind より先に見る点が重要。
 */
export function allowedWidgets(meta) {
    if (meta.foreignKey !== undefined) {
        const input = meta.kind === "number" || meta.kind === "bigint" ? "number" : "text";
        return ["select", input, "hidden"];
    }
    switch (meta.kind) {
        case "enum":
            return ["select", "text", "hidden"];
        case "boolean":
            return ["checkbox"];
        case "string":
            // PG date() の string モードはカレンダー日付なので、自由入力の widget は許さない。
            return meta.isDateOnly
                ? ["date", "text", "hidden"]
                : ["text", "textarea", "password", "hidden"];
        case "number":
        case "bigint":
            return ["number", "text", "hidden"];
        case "date":
            return meta.isDateOnly ? ["date", "text", "hidden"] : ["datetime", "text", "hidden"];
        case "json":
            return ["json", "textarea"];
        default:
            return NONE;
    }
}
export const EMPTY_CHOICE = { value: "", label: "---------" };
function editabilityOf(meta, model, mode, canChange) {
    const locked = model.readonlyFields.has(meta.key) || meta.isGenerated || meta.kind === "unknown";
    if (mode === "add") {
        return locked || meta.isAutoIncrement ? "omitted" : "editable";
    }
    // 変更ページで主キーの名前は変えられない (decision 013 item 2)。
    return locked || meta.isPrimaryKey || !canChange ? "display" : "editable";
}
function defaultWidget(meta) {
    switch (meta.kind) {
        case "enum":
            return "select";
        case "boolean":
            return "checkbox";
        case "date":
            return meta.isDateOnly ? "date" : "datetime";
        case "string":
            if (meta.isDateOnly)
                return "date";
            return meta.isLongText ? "textarea" : "text";
        case "json":
            return "json";
        case "number":
        case "bigint":
            return "number";
        default:
            return "text";
    }
}
function withEmptyChoice(meta, choices) {
    return meta.notNull ? [...choices] : [EMPTY_CHOICE, ...choices];
}
export function buildFormGroups(args) {
    const { model, mode, canChange, prefix, fkChoices, refSlugOf } = args;
    const byKey = new Map(model.meta.fields.map((f) => [f.key, f]));
    const groups = [];
    for (const fieldset of model.fieldsets) {
        const fields = [];
        for (const key of fieldset.fields) {
            const meta = byKey.get(key);
            if (meta === undefined)
                continue;
            const editability = editabilityOf(meta, model, mode, canChange);
            if (editability === "omitted")
                continue;
            const fk = meta.foreignKey;
            const fkChoice = fk?.slug === undefined ? undefined : (fkChoices.get(key) ?? []);
            const override = model.widgets[key];
            let widget = override ?? defaultWidget(meta);
            let choices;
            let fkFallbackHref;
            if (fk !== undefined && fk.slug !== undefined && fkChoice !== undefined) {
                if (fkChoice === "tooMany" || fkChoice === "noView") {
                    // select (既定でも上書きでも) だけを素の input に置き換える。他の上書きはそのまま残り、
                    // フォールバックのリンクも付かない。"noView" はリンクもしない: 参照先一覧が見えないため。
                    if (override === undefined || override === "select") {
                        widget = meta.kind === "number" || meta.kind === "bigint" ? "number" : "text";
                        if (fkChoice === "tooMany")
                            fkFallbackHref = `${prefix}/${refSlugOf(key) ?? fk.slug}/`;
                    }
                }
                else if (override === undefined) {
                    widget = "select";
                }
                if (widget === "select" && Array.isArray(fkChoice)) {
                    choices = withEmptyChoice(meta, fkChoice);
                }
            }
            else if (widget === "select" && meta.kind === "enum") {
                choices = withEmptyChoice(meta, (meta.enumValues ?? []).map((value) => ({ value, label: value })));
            }
            fields.push({
                key,
                label: key,
                meta,
                widget,
                editable: editability === "editable",
                required: meta.notNull &&
                    !(mode === "add" && meta.hasDefault) &&
                    !(mode === "change" && widget === "password"),
                ...(choices === undefined ? {} : { choices }),
                ...(fkFallbackHref === undefined ? {} : { fkFallbackHref }),
            });
        }
        if (fields.length > 0) {
            groups.push({ ...(fieldset.title === undefined ? {} : { title: fieldset.title }), fields });
        }
    }
    return groups;
}
export function editableFields(groups) {
    return groups.flatMap((group) => group.fields.filter((field) => field.editable));
}
//# sourceMappingURL=fields.js.map