export type DatePreset = "today" | "past7" | "month" | "year";
type Parts = {
    y: number;
    mo: number;
    d: number;
    h: number;
    mi: number;
    s: number;
};
export declare function resolveTimeZone(tz?: string): string;
/** ある瞬間を、指定タイムゾーンの暦の値に分解する。 */
export declare function zonedParts(instant: Date, tz: string): Parts;
/** タイムゾーン上の暦の値を、実時刻に戻す。夏時間の重複・欠落も扱う。 */
export declare function zonedToInstant(p: {
    y: number;
    mo: number;
    d: number;
    h?: number;
    mi?: number;
    s?: number;
}, tz: string): Date;
/** `<input type="datetime-local">` の値を、タイムゾーン上の実時刻に変換する。 */
export declare function parseDatetimeLocal(value: string, tz: string): Date | null;
/** `YYYY-MM-DD` を UTC 0時の Date に。タイムゾーンは関与しない。 */
export declare function parseDateOnly(value: string): Date | null;
export declare function toDatetimeLocal(instant: Date, tz: string): string;
export declare function toDateOnly(date: Date): string;
export declare function formatDateTime(instant: Date, tz: string): string;
export declare function formatDate(date: Date): string;
/** 日付フィルタの範囲を、タイムゾーン上の暦日で返す。 */
export declare function calendarPresetRange(p: DatePreset, now: Date, tz: string): {
    start: Date;
    end: Date;
};
/** 同じ範囲を、タイムゾーン上の実時刻(Instant)で返す。timestamp 列の比較用。 */
export declare function datePresetRange(p: DatePreset, now: Date, tz: string): {
    start: Date;
    end: Date;
};
export {};
//# sourceMappingURL=time.d.ts.map