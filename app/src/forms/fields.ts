import type { FieldMeta } from "../introspect/index.js";
import type { WidgetType } from "../types.js";

const NONE: readonly WidgetType[] = [];

/**
 * `options.widgets` で上書きできる widget。列の種類ごとに許可されたものだけ。
 * 上から順に評価するので、外部キーを kind より先に見る点が重要。
 * (フォームの組み立て本体は Phase 8 で追加する)
 */
export function allowedWidgets(meta: FieldMeta): readonly WidgetType[] {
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
