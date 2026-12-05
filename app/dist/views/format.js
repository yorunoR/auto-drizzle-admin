import { formatDate, formatDateTime } from "../time.js";
export const TRUNCATE_AT = 100;
function truncate(text) {
    return text.length > TRUNCATE_AT ? `${text.slice(0, TRUNCATE_AT)}…` : text;
}
function stringify(value) {
    return typeof value === "string" ? value : String(value);
}
function jsonText(value) {
    try {
        // JSON.stringify は関数とシンボルで undefined を返す。
        return JSON.stringify(value) ?? String(value);
    }
    catch {
        return String(value);
    }
}
// 整形の順序 (views.md) の規則 2 と 4-10。規則 1 と 3 は呼び出し側の入力を要する。
export function formatValue(field, value, tz, t) {
    if (value === null || value === undefined)
        return "-";
    if (typeof value === "boolean")
        return value ? "✓" : "✗";
    // 日付のみの文字列は Date ではないので、既定の規則まで素通りする (decision 023)。
    if (value instanceof Date) {
        return field.isDateOnly ? formatDate(value) : formatDateTime(value, tz);
    }
    if (field.kind === "json")
        return truncate(jsonText(value));
    if (typeof value === "bigint" || typeof value === "number")
        return String(value);
    if (value instanceof Uint8Array)
        return t.binary;
    return truncate(stringify(value));
}
// グリフだけのリテラルで、メッセージではない (decision 033 item 11)。
const PASSWORD_MASK = "********";
/** 規則 0-3 のうち最初に一致するもの。formatter は呼ばない。無ければ `undefined`。 */
function leadingRule({ value, formatter, fkLabel, masked }) {
    if (masked)
        return { rule: "masked" };
    if (formatter)
        return { rule: "formatter", formatter };
    if (value === null || value === undefined)
        return { rule: "null" };
    if (fkLabel !== undefined)
        return { rule: "fkLabel", fkLabel };
    return undefined;
}
export function formatCell(args) {
    const { field, value, row, tz, t } = args;
    const leading = leadingRule(args);
    switch (leading?.rule) {
        case "masked":
            return PASSWORD_MASK;
        case "formatter":
            return leading.formatter(value, row);
        case "null":
            return "-";
        case "fkLabel":
            return leading.fkLabel;
        case undefined:
            return formatValue(field, value, tz, t);
    }
}
/**
 * `formatCell` の規則 4 (boolean) が最初に一致したときだけ実値、そうでなければ `undefined`。
 * 一覧はグリフではなくマークを描ける (decision 039)。
 */
export function cellBoolean(args) {
    return leadingRule(args) === undefined && typeof args.value === "boolean"
        ? args.value
        : undefined;
}
//# sourceMappingURL=format.js.map