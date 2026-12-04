import type { Messages } from "../messages.js";
import { toDateOnly, toDatetimeLocal } from "../time.js";
import { formatValue } from "../views/format.js";
import { BooleanMark } from "../views/icons.js";
import type { FormField } from "./fields.js";

/**
 * 保存値 → input に出す文字列。選択は widget ではなく `meta` だけで行う。だから日付列に
 * `text` を上書きしても日付文字列が出る (decisions 019, 021)。
 */
export function toFormValue(field: FormField, value: unknown, timeZone: string): string {
  if (value === null || value === undefined) return "";
  const { kind, isDateOnly } = field.meta;
  switch (kind) {
    case "date":
      if (value instanceof Date) {
        if (Number.isNaN(value.getTime())) return "";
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

export function DisplayValue(props: {
  field: FormField;
  value: unknown;
  timeZone: string;
  t: Messages;
}) {
  const { field, value, timeZone, t } = props;
  // マスクを先に判定するので、password の値が HTML に届くことはない (decision 037)。
  const shown =
    field.widget === "password" ? (
      PASSWORD_MASK
    ) : typeof value === "boolean" ? (
      <BooleanMark value={value} t={t} />
    ) : (
      formatValue(field.meta, value, timeZone, t)
    );
  return <span class="readonly">{shown}</span>;
}

function Input(props: { field: FormField; value: string }) {
  const { field, value } = props;
  const id = `id_${field.key}`;
  const name = field.key;
  // `required` 属性はどこにも付けない。サーバー側のエラーを素のリクエストで観測できるようにするため。
  switch (field.widget) {
    case "password":
      // 値を描き戻さない。400 の再描画でも同じ (decision 037)。
      return <input type="password" name={name} id={id} />;
    case "number":
      return (
        <input
          type="number"
          name={name}
          id={id}
          value={value}
          step={field.meta.isInteger || field.meta.kind === "bigint" ? "1" : "any"}
        />
      );
    case "textarea":
      return (
        <textarea name={name} id={id}>
          {value}
        </textarea>
      );
    case "json":
      return (
        <textarea name={name} id={id} class="json">
          {value}
        </textarea>
      );
    case "checkbox":
      return <input type="checkbox" name={name} id={id} checked={value === "on"} />;
    case "select":
      return (
        <select name={name} id={id}>
          {(field.choices ?? []).map((c) => (
            <option value={c.value} selected={c.value === value}>
              {c.label}
            </option>
          ))}
        </select>
      );
    case "date":
      return <input type="date" name={name} id={id} value={value} />;
    case "datetime":
      return <input type="datetime-local" name={name} id={id} value={value} />;
    case "hidden":
      return <input type="hidden" name={name} id={id} value={value} />;
    default:
      return <input type="text" name={name} id={id} value={value} />;
  }
}

export function Widget(props: { field: FormField; value: string; error?: string; t: Messages }) {
  const { field, value, error, t } = props;
  return (
    <>
      {error === undefined ? null : (
        <ul class="errorlist">
          <li>{error}</li>
        </ul>
      )}
      <Input field={field} value={value} />
      {field.fkFallbackHref === undefined ? null : (
        <>
          {" "}
          <a href={field.fkFallbackHref}>{t.openRelated}</a>
          <p class="help">{t.fkTooMany}</p>
        </>
      )}
    </>
  );
}
