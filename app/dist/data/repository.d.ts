import type { Dialect, ModelMeta } from "../introspect/index.js";
import { type OrderItem } from "./query.js";
export interface ListParams {
    q?: string;
    searchFields: string[];
    filters: Record<string, string>;
    ordering: OrderItem[];
    /** 1始まり。 */
    page: number;
    perPage: number;
}
export type DbRow = Record<string, unknown>;
export interface Repository {
    list(meta: ModelMeta, p: ListParams): Promise<{
        rows: DbRow[];
        total: number;
    }>;
    get(meta: ModelMeta, pk: string): Promise<DbRow | null>;
    getMany(meta: ModelMeta, pks: readonly string[]): Promise<DbRow[]>;
    create(meta: ModelMeta, data: Record<string, unknown>): Promise<DbRow>;
    update(meta: ModelMeta, pk: string, data: Record<string, unknown>): Promise<DbRow | null>;
    delete(meta: ModelMeta, pks: readonly string[]): Promise<number>;
    options(meta: ModelMeta, opts: {
        limit: number;
        ordering: OrderItem[];
        toLabel: (row: DbRow) => string;
    }): Promise<{
        value: string;
        label: string;
    }[]>;
}
export declare function createRepository(cfg: {
    db: unknown;
    dialect: Dialect;
    timeZone: string;
    /** テストで時刻を固定するための差し込み口。 */
    now?: () => Date;
}): Repository;
//# sourceMappingURL=repository.d.ts.map