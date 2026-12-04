import { parseFieldValue } from "../data/query.js";
import type { Messages } from "../messages.js";
import { parseDateOnly, parseDatetimeLocal } from "../time.js";
import type { FormBody } from "../types.js";
import type { FormField, FormMode } from "./fields.js";

export type { FormBody };

// 複数値のキーは最後の文字列を使う。`File` (や欠落) は「無い」と同じ扱い。
function lastString(body: FormBody, key: string): string | undefined {
  const raw = body[key];
  if (raw === undefined) return undefined;
  if (typeof raw === "string") return raw;
  if (Array.isArray(raw)) {
    for (let i = raw.length - 1; i >= 0; i--) {
      const v = raw[i];
      if (typeof v === "string") return v;
    }
  }
  return undefined;
}

// 未チェックの checkbox は送信されないので、不在 = false。
function isChecked(raw: string | undefined): boolean {
  return raw !== undefined && raw !== "0" && raw !== "false";
}

type Parsed = { value: unknown } | { error: string };

function parseByKind(field: FormField, raw: string, timeZone: string, t: Messages): Parsed {
  const { meta } = field;
  switch (meta.kind) {
    case "number": {
      const trimmed = raw.trim();
      // Number("") は 0 になるので、空白だけの入力は明示的に拒否する。
      const n = trimmed === "" ? Number.NaN : Number(trimmed);
      if (!Number.isFinite(n)) return { error: t.invalidNumber };
      if (!meta.isInteger) return { value: n };
      const value = parseFieldValue(meta, trimmed);
      return value === null ? { error: t.invalidInteger } : { value };
    }
    case "bigint": {
      const value = parseFieldValue(meta, raw.trim());
      return value === null ? { error: t.invalidInteger } : { value };
    }
    case "date": {
      // 日付のみの列は UTC の暦日。TZ を適用すると保存される日がずれる。
      const date = meta.isDateOnly
        ? parseDateOnly(raw.trim())
        : parseDatetimeLocal(raw.trim(), timeZone);
      return date === null ? { error: t.invalidDate } : { value: date };
    }
    case "json":
      try {
        return { value: JSON.parse(raw) };
      } catch {
        return { error: t.invalidJson };
      }
    case "enum":
      return meta.enumValues?.includes(raw) ? { value: raw } : { error: t.invalidChoice };
    case "string": {
      if (!meta.isDateOnly) return { value: raw };
      // PG は不可能な日付を汎用の DB エラーでしか弾かず、他の書式は通してしまう。
      const v = raw.trim();
      return parseDateOnly(v) === null ? { error: t.invalidDate } : { value: v };
    }
    default:
      return { value: raw };
  }
}

export function coerceForm(
  fields: FormField[],
  body: FormBody,
  mode: FormMode,
  timeZone: string,
  t: Messages,
): { data: Record<string, unknown>; errors: Record<string, string> } {
  const data: Record<string, unknown> = {};
  const errors: Record<string, string> = {};
  // 読むのは編集可能な列だけ。他の本文キーは無視する (mass assignment 対策)。
  for (const field of fields) {
    if (!field.editable) continue;
    const { key, meta } = field;
    const raw = lastString(body, key);
    if (meta.kind === "boolean") {
      data[key] = isChecked(raw);
      continue;
    }
    if (raw === undefined || raw === "") {
      // データの扱いが widget に依存する唯一の場所 (decision 037): password input は
      // 事前入力されないので、変更時の空送信は保存値を保たなければならない。
      if (field.widget === "password" && mode === "change") continue;
      if (!meta.notNull) data[key] = null;
      else if (!(meta.hasDefault && mode === "add")) errors[key] = t.required;
      continue;
    }
    const parsed = parseByKind(field, raw, timeZone, t);
    if ("error" in parsed) errors[key] = parsed.error;
    else data[key] = parsed.value;
  }
  return { data, errors };
}

/** 失敗したフォームを描き直すための、編集可能な列の送信文字列。 */
export function rawValues(fields: FormField[], body: FormBody): Record<string, string> {
  const out: Record<string, string> = {};
  for (const field of fields) {
    if (!field.editable) continue;
    const raw = lastString(body, field.key);
    out[field.key] = field.meta.kind === "boolean" ? (isChecked(raw) ? "on" : "") : (raw ?? "");
  }
  return out;
}
