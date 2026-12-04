import { describe, expect, it } from "vitest";
import {
  calendarPresetRange,
  datePresetRange,
  formatDate,
  formatDateTime,
  parseDateOnly,
  parseDatetimeLocal,
  resolveTimeZone,
  toDateOnly,
  toDatetimeLocal,
  zonedParts,
  zonedToInstant,
} from "../src/time.js";

const TZ = "Asia/Tokyo"; // UTC+9, 夏時間なし

describe("resolveTimeZone", () => {
  it("returns the given zone or the process zone", () => {
    expect(resolveTimeZone("Asia/Tokyo")).toBe("Asia/Tokyo");
    expect(resolveTimeZone()).toBe(new Intl.DateTimeFormat().resolvedOptions().timeZone);
  });

  it("rejects an unknown zone", () => {
    expect(() => resolveTimeZone("Mars/Olympus")).toThrow(
      'auto-drizzle-admin: invalid timeZone "Mars/Olympus"',
    );
  });
});

describe("zonedParts / formatting", () => {
  const instant = new Date("2026-10-07T00:00:00Z");

  it("breaks an instant into the zone's calendar values", () => {
    expect(zonedParts(instant, TZ)).toEqual({ y: 2026, mo: 10, d: 7, h: 9, mi: 0, s: 0 });
    expect(zonedParts(instant, "UTC")).toEqual({ y: 2026, mo: 10, d: 7, h: 0, mi: 0, s: 0 });
  });

  it("formats for display and for datetime-local", () => {
    expect(formatDateTime(instant, TZ)).toBe("2026/10/07 09:00");
    expect(toDatetimeLocal(instant, TZ)).toBe("2026-10-07T09:00");
    expect(formatDate(instant)).toBe("2026/10/07");
    expect(toDateOnly(instant)).toBe("2026-10-07");
  });
});

describe("parsing", () => {
  it("parses datetime-local in the zone and round-trips", () => {
    const d = parseDatetimeLocal("2026-10-07T09:00", TZ);
    expect(d?.toISOString()).toBe("2026-10-07T00:00:00.000Z");
    expect(toDatetimeLocal(d as Date, TZ)).toBe("2026-10-07T09:00");
  });

  it("rejects malformed and impossible datetimes", () => {
    expect(parseDatetimeLocal("2026-10-07", TZ)).toBeNull();
    expect(parseDatetimeLocal("2026-10-07T25:00", TZ)).toBeNull();
    expect(parseDatetimeLocal("2026-02-30T10:00", TZ)).toBeNull();
  });

  it("parses a calendar date as UTC midnight", () => {
    expect(parseDateOnly("2026-10-07")?.toISOString()).toBe("2026-10-07T00:00:00.000Z");
    expect(parseDateOnly("2026-02-30")).toBeNull();
    expect(parseDateOnly("07/10/2026")).toBeNull();
  });
});

describe("zonedToInstant around DST", () => {
  const NY = "America/New_York";

  it("resolves a normal local time", () => {
    expect(zonedToInstant({ y: 2026, mo: 7, d: 1, h: 12 }, NY).toISOString()).toBe(
      "2026-07-01T16:00:00.000Z",
    );
  });

  it("moves a non-existent time forward past the spring-forward gap", () => {
    // 2026-03-08 02:30 は NY に存在しない (02:00 → 03:00)。ギャップ後の最初の瞬間になる。
    expect(zonedToInstant({ y: 2026, mo: 3, d: 8, h: 2, mi: 30 }, NY).toISOString()).toBe(
      "2026-03-08T07:30:00.000Z",
    );
  });

  it("picks the first occurrence in a fall-back overlap", () => {
    // 2026-11-01 01:30 は2回ある。最初のもの (EDT) を選ぶ。
    expect(zonedToInstant({ y: 2026, mo: 11, d: 1, h: 1, mi: 30 }, NY).toISOString()).toBe(
      "2026-11-01T05:30:00.000Z",
    );
  });
});

describe("preset ranges", () => {
  const now = new Date("2026-10-06T16:00:00Z"); // JST 2026-10-07 01:00

  it("computes calendar ranges in the zone", () => {
    expect(calendarPresetRange("today", now, TZ)).toEqual({
      start: new Date("2026-10-07T00:00:00Z"),
      end: new Date("2026-10-08T00:00:00Z"),
    });
    expect(calendarPresetRange("past7", now, TZ).start).toEqual(new Date("2026-10-01T00:00:00Z"));
    expect(calendarPresetRange("month", now, TZ)).toEqual({
      start: new Date("2026-10-01T00:00:00Z"),
      end: new Date("2026-11-01T00:00:00Z"),
    });
    expect(calendarPresetRange("year", now, TZ)).toEqual({
      start: new Date("2026-01-01T00:00:00Z"),
      end: new Date("2027-01-01T00:00:00Z"),
    });
  });

  it("converts the calendar range to instants", () => {
    const { start, end } = datePresetRange("today", now, TZ);
    expect(start.toISOString()).toBe("2026-10-06T15:00:00.000Z");
    expect(end.toISOString()).toBe("2026-10-07T15:00:00.000Z");
  });

  it("handles a DST transition inside the day", () => {
    // NY の 2026-03-08 は 02:00 に夏時間へ移行する。1日は23時間になる。
    const day = new Date("2026-03-08T12:00:00Z");
    const { start, end } = datePresetRange("today", day, "America/New_York");
    expect(start.toISOString()).toBe("2026-03-08T05:00:00.000Z");
    expect(end.toISOString()).toBe("2026-03-09T04:00:00.000Z");
  });
});
