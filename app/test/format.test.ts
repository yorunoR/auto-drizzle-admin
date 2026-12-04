import { describe, expect, it, vi } from "vitest";
import type { FieldMeta } from "../src/introspect/index.js";
import { MESSAGES } from "../src/messages.js";
import { cellBoolean, formatCell, formatValue, TRUNCATE_AT } from "../src/views/format.js";

const TOKYO = "Asia/Tokyo";
const NY = "America/New_York";

function field(overrides: Partial<FieldMeta> = {}): FieldMeta {
  return {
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
    ...overrides,
  };
}

const cell = (args: Partial<Parameters<typeof formatCell>[0]> & { value: unknown }) =>
  formatCell({ field: field(), row: {}, tz: TOKYO, t: MESSAGES.en, ...args });

describe("formatCell masked", () => {
  it.each([
    { name: "文字列", args: { value: "s3cret" } },
    { name: "null", args: { value: null } },
    { name: "formatter", args: { value: "s3cret", formatter: () => "custom" } },
    { name: "fkLabel", args: { value: 42, fkLabel: "Alice" } },
  ])("$name でもマスクを出す", ({ args }) => {
    expect(cell({ ...args, masked: true })).toBe("********");
  });
});

describe("formatCell の規則順", () => {
  it("1: formatter の出力をそのまま返す (null でも markup でも)", () => {
    expect(cell({ value: "x", formatter: () => "<b>bold</b>" })).toBe("<b>bold</b>");
    expect(cell({ value: null, formatter: () => "custom" })).toBe("custom");
  });

  it("1: formatter に値と行を渡す", () => {
    const row = { id: 1 };
    expect(cell({ value: 7, row, formatter: (v, r) => `${v}:${JSON.stringify(r)}` })).toBe(
      '7:{"id":1}',
    );
  });

  it("2: null と undefined はダッシュ", () => {
    expect(cell({ value: null })).toBe("-");
    expect(cell({ value: undefined })).toBe("-");
    expect(cell({ value: null, fkLabel: "label" })).toBe("-");
  });

  it("3: 数値の FK 値は fkLabel を出す", () => {
    const fk = field({ kind: "number", isInteger: true });
    expect(cell({ field: fk, value: 42, fkLabel: "Alice" })).toBe("Alice");
  });

  it("4: boolean は ✓/✗", () => {
    expect(cell({ value: true })).toBe("✓");
    expect(cell({ value: false })).toBe("✗");
  });

  it("5: date-only の Date はどの TZ でも UTC の暦日", () => {
    const f = field({ kind: "date", isDateOnly: true });
    const value = new Date("2026-10-07T00:00:00.000Z");
    expect(cell({ field: f, value, tz: TOKYO })).toBe("2026/10/07");
    expect(cell({ field: f, value, tz: NY })).toBe("2026/10/07");
  });

  it("6: timestamp は指定 TZ の formatDateTime", () => {
    const f = field({ kind: "date" });
    const value = new Date("2026-10-07T00:00:00.000Z");
    expect(cell({ field: f, value, tz: TOKYO })).toBe("2026/10/07 09:00");
    expect(cell({ field: f, value, tz: NY })).toBe("2026/10/06 20:00");
  });

  it("7: json は JSON.stringify", () => {
    const f = field({ kind: "json" });
    expect(cell({ field: f, value: { a: [1, "x"] } })).toBe('{"a":[1,"x"]}');
    expect(cell({ field: f, value: "text" })).toBe('"text"');
  });

  it("8: 数値と bigint は String", () => {
    expect(cell({ value: 1.5 })).toBe("1.5");
    expect(cell({ value: 9007199254740993n })).toBe("9007199254740993");
  });

  it("9: バイナリはプレースホルダ", () => {
    expect(cell({ value: new Uint8Array([1, 2]) })).toBe("[binary]");
    expect(cell({ value: Buffer.from("ab") })).toBe("[binary]");
  });

  it("9: プレースホルダの文言は辞書から取る", () => {
    expect(cell({ value: new Uint8Array([1, 2]), t: MESSAGES.ja })).toBe(MESSAGES.ja.binary);
    expect(MESSAGES.ja.binary).toBe("[バイナリ]");
  });

  it("10: 日付のみの文字列は保存されたまま", () => {
    const f = field({ kind: "string", isDateOnly: true });
    expect(cell({ field: f, value: "2026-10-07" })).toBe("2026-10-07");
  });

  it("10: それ以外は String", () => {
    expect(cell({ value: "<i>x</i>" })).toBe("<i>x</i>");
    expect(cell({ value: Symbol("s") })).toBe("Symbol(s)");
  });
});

describe("切り詰め", () => {
  it("101文字は100文字 + 省略記号", () => {
    const out = formatValue(field(), "a".repeat(TRUNCATE_AT + 1), TOKYO, MESSAGES.en);
    expect(out).toBe(`${"a".repeat(TRUNCATE_AT)}…`);
    expect(out).toHaveLength(TRUNCATE_AT + 1);
  });

  it("直列化が100文字を超える json も切る", () => {
    const value = { text: "d".repeat(TRUNCATE_AT) };
    const json = JSON.stringify(value);
    expect(json.length).toBeGreaterThan(TRUNCATE_AT);
    expect(formatValue(field({ kind: "json" }), value, TOKYO, MESSAGES.en)).toBe(
      `${json.slice(0, TRUNCATE_AT)}…`,
    );
  });

  it("100文字ちょうどは切らない", () => {
    const text = "b".repeat(TRUNCATE_AT);
    expect(formatValue(field(), text, TOKYO, MESSAGES.en)).toBe(text);
  });

  it("formatter の出力は切らない", () => {
    const long = "c".repeat(300);
    expect(cell({ value: "x", formatter: () => long })).toBe(long);
  });
});

describe("formatValue", () => {
  it("規則 2 と 4-10 を適用する", () => {
    expect(formatValue(field(), null, TOKYO, MESSAGES.en)).toBe("-");
    expect(formatValue(field(), true, TOKYO, MESSAGES.en)).toBe("✓");
    expect(formatValue(field({ kind: "json" }), [1], TOKYO, MESSAGES.en)).toBe("[1]");
    expect(formatValue(field(), 3, TOKYO, MESSAGES.en)).toBe("3");
  });
});

describe("cellBoolean", () => {
  const bool = (args: Partial<Parameters<typeof formatCell>[0]> & { value: unknown }) =>
    cellBoolean({ field: field(), row: {}, tz: TOKYO, t: MESSAGES.en, ...args });

  it.each([
    { name: "true", value: true },
    { name: "false", value: false },
  ])("$name は実値を返す", ({ value }) => {
    expect(bool({ value })).toBe(value);
  });

  it.each([
    { name: "masked", args: { value: true, masked: true } },
    { name: "formatter", args: { value: true, formatter: () => "on" } },
    { name: "fkLabel", args: { value: true, fkLabel: "Alice" } },
    { name: "null", args: { value: null } },
    { name: "undefined", args: { value: undefined } },
    { name: "数値 1", args: { value: 1 } },
    { name: '文字列 "true"', args: { value: "true" } },
  ])("$name は undefined", ({ args }) => {
    expect(bool(args)).toBeUndefined();
  });
});

describe("formatter の呼び出し", () => {
  it("cellBoolean は formatter を呼ばない", () => {
    const formatter = vi.fn(() => "x");
    expect(
      cellBoolean({ field: field(), row: {}, tz: TOKYO, t: MESSAGES.en, value: true, formatter }),
    ).toBeUndefined();
    expect(formatter).not.toHaveBeenCalled();
  });

  it("formatCell は formatter を1回だけ呼ぶ", () => {
    const formatter = vi.fn(() => "x");
    expect(cell({ value: true, formatter })).toBe("x");
    expect(formatter).toHaveBeenCalledTimes(1);
  });
});
