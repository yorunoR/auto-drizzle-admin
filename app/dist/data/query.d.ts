import { type SQL } from "drizzle-orm";
import type { Dialect, FieldMeta, ModelMeta } from "../introspect/index.js";
export type OrderItem = {
    key: string;
    desc: boolean;
};
/** LIKE のワイルドカードを無効化する。`%` `_` `\` をエスケープ。 */
export declare function escapeLike(s: string): string;
export declare function buildSearch(meta: ModelMeta, searchFields: string[], q: string | undefined, dialect: Dialect): SQL | undefined;
export declare function buildFilters(meta: ModelMeta, filters: Record<string, string>, timeZone: string, now: Date): SQL[];
/** 指定の並び順 + PK 昇順のタイブレーカー。 */
export declare function buildOrderBy(meta: ModelMeta, ordering: OrderItem[]): SQL[];
/** DB が拒否する値は null を返す。呼び出し側はそれをパラメータにしない。 */
export declare function parseFieldValue(field: FieldMeta, raw: string): string | number | bigint | null;
export declare function parsePk(field: FieldMeta, raw: string): string | number | bigint | null;
//# sourceMappingURL=query.d.ts.map