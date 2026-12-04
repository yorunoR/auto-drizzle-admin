import type { FieldMeta } from "../introspect/index.js";
import type { ResolvedModel, WidgetType } from "../types.js";

const NONE: readonly WidgetType[] = [];

/**
 * `options.widgets` で上書きできる widget。列の種類ごとに許可されたものだけ。
 * 上から順に評価するので、外部キーを kind より先に見る点が重要。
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

export type FormMode = "add" | "change";
export type Choice = { value: string; label: string };

export interface FormField {
  key: string;
  /** v1 に verbose name は無いので、ラベルはキーそのもの。 */
  label: string;
  meta: FieldMeta;
  widget: WidgetType;
  /** false なら表示専用で、リクエスト本文からは決して読まない。 */
  editable: boolean;
  /** UI の目印だけ。実際の必須判定は coerce が行う。 */
  required: boolean;
  /** select widget のみ。nullable なら先頭に空の選択肢が付く。 */
  choices?: Choice[];
  /** 選択肢が多すぎる FK: 参照先の一覧ページへのリンク。 */
  fkFallbackHref?: string;
}

export interface FormGroup {
  title?: string;
  fields: FormField[];
}

export const EMPTY_CHOICE: Choice = { value: "", label: "---------" };

type Editability = "omitted" | "display" | "editable";

function editabilityOf(
  meta: FieldMeta,
  model: ResolvedModel,
  mode: FormMode,
  canChange: boolean,
): Editability {
  const locked = model.readonlyFields.has(meta.key) || meta.isGenerated || meta.kind === "unknown";
  if (mode === "add") {
    return locked || meta.isAutoIncrement ? "omitted" : "editable";
  }
  // 変更ページで主キーの名前は変えられない (decision 013 item 2)。
  return locked || meta.isPrimaryKey || !canChange ? "display" : "editable";
}

function defaultWidget(meta: FieldMeta): WidgetType {
  switch (meta.kind) {
    case "enum":
      return "select";
    case "boolean":
      return "checkbox";
    case "date":
      return meta.isDateOnly ? "date" : "datetime";
    case "string":
      if (meta.isDateOnly) return "date";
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

function withEmptyChoice(meta: FieldMeta, choices: readonly Choice[]): Choice[] {
  return meta.notNull ? [...choices] : [EMPTY_CHOICE, ...choices];
}

export function buildFormGroups(args: {
  model: ResolvedModel;
  mode: FormMode;
  canChange: boolean;
  prefix: string;
  /** フィールドキー → 選択肢。参照先モデルが登録済みの FK 列のみ。 */
  fkChoices: ReadonlyMap<string, Choice[] | "tooMany" | "noView">;
  refSlugOf: (key: string) => string | undefined;
}): FormGroup[] {
  const { model, mode, canChange, prefix, fkChoices, refSlugOf } = args;
  const byKey = new Map(model.meta.fields.map((f) => [f.key, f]));
  const groups: FormGroup[] = [];

  for (const fieldset of model.fieldsets) {
    const fields: FormField[] = [];
    for (const key of fieldset.fields) {
      const meta = byKey.get(key);
      if (meta === undefined) continue;
      const editability = editabilityOf(meta, model, mode, canChange);
      if (editability === "omitted") continue;

      const fk = meta.foreignKey;
      const fkChoice = fk?.slug === undefined ? undefined : (fkChoices.get(key) ?? []);
      const override = model.widgets[key];
      let widget = override ?? defaultWidget(meta);
      let choices: Choice[] | undefined;
      let fkFallbackHref: string | undefined;

      if (fk !== undefined && fk.slug !== undefined && fkChoice !== undefined) {
        if (fkChoice === "tooMany" || fkChoice === "noView") {
          // select (既定でも上書きでも) だけを素の input に置き換える。他の上書きはそのまま残り、
          // フォールバックのリンクも付かない。"noView" はリンクもしない: 参照先一覧が見えないため。
          if (override === undefined || override === "select") {
            widget = meta.kind === "number" || meta.kind === "bigint" ? "number" : "text";
            if (fkChoice === "tooMany") fkFallbackHref = `${prefix}/${refSlugOf(key) ?? fk.slug}/`;
          }
        } else if (override === undefined) {
          widget = "select";
        }
        if (widget === "select" && Array.isArray(fkChoice)) {
          choices = withEmptyChoice(meta, fkChoice);
        }
      } else if (widget === "select" && meta.kind === "enum") {
        choices = withEmptyChoice(
          meta,
          (meta.enumValues ?? []).map((value) => ({ value, label: value })),
        );
      }

      fields.push({
        key,
        label: key,
        meta,
        widget,
        editable: editability === "editable",
        required:
          meta.notNull &&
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

export function editableFields(groups: FormGroup[]): FormField[] {
  return groups.flatMap((group) => group.fields.filter((field) => field.editable));
}
