import type { DbRow } from "../data/repository.js";
import type { FieldMeta } from "../introspect/index.js";
import type { Messages } from "../messages.js";
export declare const TRUNCATE_AT = 100;
export declare function formatValue(field: FieldMeta, value: unknown, tz: string, t: Messages): string;
interface CellArgs {
    field: FieldMeta;
    value: unknown;
    row: DbRow;
    tz: string;
    t: Messages;
    formatter?: (v: unknown, row: DbRow) => string;
    fkLabel?: string;
    /** password widget の列: 値は HTML に一切出さない (decision 037)。 */
    masked?: boolean;
}
export declare function formatCell(args: CellArgs): string;
/**
 * `formatCell` の規則 4 (boolean) が最初に一致したときだけ実値、そうでなければ `undefined`。
 * 一覧はグリフではなくマークを描ける (decision 039)。
 */
export declare function cellBoolean(args: CellArgs): boolean | undefined;
export {};
//# sourceMappingURL=format.d.ts.map