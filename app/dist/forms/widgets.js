import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "hono/jsx/jsx-runtime";
import { toDateOnly, toDatetimeLocal } from "../time.js";
import { formatValue } from "../views/format.js";
import { BooleanMark } from "../views/icons.js";
/**
 * 保存値 → input に出す文字列。選択は widget ではなく `meta` だけで行う。だから日付列に
 * `text` を上書きしても日付文字列が出る (decisions 019, 021)。
 */
export function toFormValue(field, value, timeZone) {
    if (value === null || value === undefined)
        return "";
    const { kind, isDateOnly } = field.meta;
    switch (kind) {
        case "date":
            if (value instanceof Date) {
                if (Number.isNaN(value.getTime()))
                    return "";
                return isDateOnly ? toDateOnly(value) : toDatetimeLocal(value, timeZone);
            }
            return String(value);
        case "boolean":
            return value === true ? "on" : "";
        case "json":
            // JSON.stringify は関数とシンボルで undefined を返す。
            return JSON.stringify(value, null, 2) ?? "";
        case "number":
        case "bigint":
            return String(value);
        default:
            // 日付のみの文字列は保存された `YYYY-MM-DD` のまま (decision 023)。
            return typeof value === "string" ? value : String(value);
    }
}
// グリフだけのリテラルで、メッセージではない (decision 033 item 11)。
const PASSWORD_MASK = "********";
export function DisplayValue(props) {
    const { field, value, timeZone, t } = props;
    // マスクを先に判定するので、password の値が HTML に届くことはない (decision 037)。
    const shown = field.widget === "password" ? (PASSWORD_MASK) : typeof value === "boolean" ? (_jsx(BooleanMark, { value: value, t: t })) : (formatValue(field.meta, value, timeZone, t));
    return _jsx("span", { class: "readonly", children: shown });
}
function Input(props) {
    const { field, value } = props;
    const id = `id_${field.key}`;
    const name = field.key;
    // `required` 属性はどこにも付けない。サーバー側のエラーを素のリクエストで観測できるようにするため。
    switch (field.widget) {
        case "password":
            // 値を描き戻さない。400 の再描画でも同じ (decision 037)。
            return _jsx("input", { type: "password", name: name, id: id });
        case "number":
            return (_jsx("input", { type: "number", name: name, id: id, value: value, step: field.meta.isInteger || field.meta.kind === "bigint" ? "1" : "any" }));
        case "textarea":
            return (_jsx("textarea", { name: name, id: id, children: value }));
        case "json":
            return (_jsx("textarea", { name: name, id: id, class: "json", children: value }));
        case "checkbox":
            return _jsx("input", { type: "checkbox", name: name, id: id, checked: value === "on" });
        case "select":
            return (_jsx("select", { name: name, id: id, children: (field.choices ?? []).map((c) => (_jsx("option", { value: c.value, selected: c.value === value, children: c.label }))) }));
        case "date":
            return _jsx("input", { type: "date", name: name, id: id, value: value });
        case "datetime":
            return _jsx("input", { type: "datetime-local", name: name, id: id, value: value });
        case "hidden":
            return _jsx("input", { type: "hidden", name: name, id: id, value: value });
        default:
            return _jsx("input", { type: "text", name: name, id: id, value: value });
    }
}
export function Widget(props) {
    const { field, value, error, t } = props;
    return (_jsxs(_Fragment, { children: [error === undefined ? null : (_jsx("ul", { class: "errorlist", children: _jsx("li", { children: error }) })), _jsx(Input, { field: field, value: value }), field.fkFallbackHref === undefined ? null : (_jsxs(_Fragment, { children: [" ", _jsx("a", { href: field.fkFallbackHref, children: t.openRelated }), _jsx("p", { class: "help", children: t.fkTooMany })] }))] }));
}
//# sourceMappingURL=widgets.js.map