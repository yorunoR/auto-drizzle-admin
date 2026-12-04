import { describe, expect, it } from "vitest";
import { coerceForm, rawValues } from "../src/forms/coerce.js";
import type { FormField } from "../src/forms/fields.js";
import { toFormValue } from "../src/forms/widgets.js";
import type { FieldMeta } from "../src/introspect/index.js";
import { MESSAGES } from "../src/messages.js";

const TOKYO = "Asia/Tokyo";
const t = MESSAGES.en;

const meta = (over: Partial<FieldMeta> = {}): FieldMeta => ({
  key: "f",
  dbName: "f",
  kind: "string",
  notNull: false,
  hasDefault: false,
  isPrimaryKey: false,
  isAutoIncrement: false,
  isInteger: false,
  isLongText: false,
  isDateOnly: false,
  isGenerated: false,
  ...over,
});

const field = (over: Partial<FieldMeta> = {}, widget: FormField["widget"] = "text"): FormField => ({
  key: over.key ?? "f",
  label: over.key ?? "f",
  meta: meta(over),
  widget,
  editable: true,
  required: false,
});

const coerce = (
  fields: FormField[],
  body: Record<string, string>,
  mode: "add" | "change" = "add",
) => coerceForm(fields, body, mode, TOKYO, t);

describe("空文字の扱い", () => {
  it("nullable は null", () => {
    expect(coerce([field({ notNull: false })], {}).data.f).toBeNull();
  });

  it("notNull は required エラー", () => {
    const out = coerce([field({ notNull: true })], {});
    expect(out.errors.f).toBe(t.required);
    expect(out.data).not.toHaveProperty("f");
  });

  it("追加 + 既定値ありなら省略できる", () => {
    const out = coerce([field({ notNull: true, hasDefault: true })], {}, "add");
    expect(out.errors).toEqual({});
    expect(out.data).not.toHaveProperty("f");
  });

  it("変更 + password の空欄は値を保持する (キー自体を作らない)", () => {
    const out = coerce([field({ notNull: true }, "password")], { f: "" }, "change");
    expect(out.errors).toEqual({});
    expect(out.data).not.toHaveProperty("f");
  });
});

describe("boolean", () => {
  it("未送信は false", () => {
    expect(coerce([field({ kind: "boolean", notNull: true })], {}).data.f).toBe(false);
  });

  it("on は true、0 と false は false", () => {
    const f = [field({ kind: "boolean" })];
    expect(coerce(f, { f: "on" }).data.f).toBe(true);
    expect(coerce(f, { f: "0" }).data.f).toBe(false);
    expect(coerce(f, { f: "false" }).data.f).toBe(false);
  });
});

describe("number", () => {
  const f = [field({ kind: "number" })];

  it("小数と整数を受け付ける", () => {
    expect(coerce(f, { f: "1.5" }).data.f).toBe(1.5);
    expect(coerce(f, { f: " 42 " }).data.f).toBe(42);
  });

  it.each(["", " ", "abc", "1,000"])("%s は invalidNumber", (raw) => {
    // 空文字は nullable の null になるので、notNull にして必須経路に乗せる。
    const out = coerce([field({ kind: "number", notNull: true })], { f: raw });
    expect(out.errors.f).toBe(raw === "" ? t.required : t.invalidNumber);
  });

  it("整数列では小数を拒否する", () => {
    expect(coerce([field({ kind: "number", isInteger: true })], { f: "1.5" }).errors.f).toBe(
      t.invalidInteger,
    );
    expect(coerce([field({ kind: "number", isInteger: true })], { f: "2" }).data.f).toBe(2);
  });
});

describe("bigint と json と enum", () => {
  it("bigint は安全整数の外でも通る", () => {
    expect(coerce([field({ kind: "bigint" })], { f: "9007199254740993" }).data.f).toBe(
      9007199254740993n,
    );
    expect(coerce([field({ kind: "bigint" })], { f: "1.5" }).errors.f).toBe(t.invalidInteger);
  });

  it("json は parse する", () => {
    expect(coerce([field({ kind: "json" })], { f: '{"a":1}' }).data.f).toEqual({ a: 1 });
    expect(coerce([field({ kind: "json" })], { f: "{" }).errors.f).toBe(t.invalidJson);
  });

  it("enum は選択肢だけ", () => {
    const f = [field({ kind: "enum", enumValues: ["a", "b"] })];
    expect(coerce(f, { f: "b" }).data.f).toBe("b");
    expect(coerce(f, { f: "c" }).errors.f).toBe(t.invalidChoice);
  });
});

describe("date", () => {
  it("datetime は TZ で instant に変換する", () => {
    const out = coerce([field({ kind: "date", key: "at" })], { at: "2026-10-07T00:00" });
    expect((out.data.at as Date).toISOString()).toBe("2026-10-06T15:00:00.000Z");
  });

  it("date-only は UTC の暦日", () => {
    const out = coerce([field({ kind: "date", isDateOnly: true, key: "day" })], {
      day: "2026-10-07",
    });
    expect((out.data.day as Date).toISOString()).toBe("2026-10-07T00:00:00.000Z");
  });

  it("不正な日付は invalidDate", () => {
    expect(coerce([field({ kind: "date" })], { f: "2026-13-01T00:00" }).errors.f).toBe(
      t.invalidDate,
    );
    expect(
      coerce([field({ kind: "string", isDateOnly: true })], { f: "2026-02-30" }).errors.f,
    ).toBe(t.invalidDate);
  });
});

describe("本文の読み方", () => {
  it("複数値は最後の文字列を使う", () => {
    const out = coerceForm([field({ key: "f" })], { f: ["a", "b"] }, "add", TOKYO, t);
    expect(out.data.f).toBe("b");
  });

  it("File は無いものとして扱う", () => {
    const file = new File(["x"], "x.txt");
    const out = coerceForm([field({ key: "f", notNull: false })], { f: file }, "add", TOKYO, t);
    expect(out.data.f).toBeNull();
  });

  it("編集不可の列は本文から読まない", () => {
    const f = { ...field({ key: "f" }), editable: false };
    expect(coerceForm([f], { f: "x" }, "add", TOKYO, t).data).toEqual({});
  });
});

describe("toFormValue", () => {
  it("日時は TZ の datetime-local、date-only は暦日", () => {
    const at = new Date("2026-10-07T00:00:00Z");
    expect(toFormValue(field({ kind: "date", key: "at" }), at, TOKYO)).toBe("2026-10-07T09:00");
    expect(toFormValue(field({ kind: "date", isDateOnly: true }), at, TOKYO)).toBe("2026-10-07");
    expect(toFormValue(field({ kind: "date" }), "not-a-date", TOKYO)).toBe("not-a-date");
  });

  it("boolean は on / 空、json は整形、null は空", () => {
    expect(toFormValue(field({ kind: "boolean" }), true, TOKYO)).toBe("on");
    expect(toFormValue(field({ kind: "boolean" }), false, TOKYO)).toBe("");
    expect(toFormValue(field({ kind: "json" }), { a: 1 }, TOKYO)).toBe('{\n  "a": 1\n}');
    expect(toFormValue(field(), null, TOKYO)).toBe("");
  });
});

describe("rawValues", () => {
  it("編集可能な列だけを文字列で返す", () => {
    const fields = [field({ key: "a" }), { ...field({ key: "b" }), editable: false }];
    expect(rawValues(fields, { a: "x", b: "y" })).toEqual({ a: "x" });
  });

  it("boolean は on / 空に正規化する", () => {
    expect(rawValues([field({ key: "b", kind: "boolean" })], { b: "on" })).toEqual({ b: "on" });
    expect(rawValues([field({ key: "b", kind: "boolean" })], {})).toEqual({ b: "" });
  });
});
