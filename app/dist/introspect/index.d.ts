import { type Column, type Table } from "drizzle-orm";
export type Dialect = "sqlite" | "postgres";
export type FieldKind = "string" | "number" | "bigint" | "boolean" | "date" | "json" | "enum" | "unknown";
export interface FieldMeta {
    /** Drizzle のプロパティ名 (JS 側のキー)。 */
    key: string;
    /** DB 上の列名。key と違うことがある (列名を明示した場合)。 */
    dbName: string;
    kind: FieldKind;
    enumValues?: string[];
    notNull: boolean;
    hasDefault: boolean;
    isPrimaryKey: boolean;
    isAutoIncrement: boolean;
    /** number かつ DB 側が整数型。小数を受け付けない入力の判定に使う。 */
    isInteger: boolean;
    /** PG の text()。フォームで textarea にする判定に使う。 */
    isLongText: boolean;
    /** カレンダー日付の列。TZ で日付がずれてはいけない。 */
    isDateOnly: boolean;
    isGenerated: boolean;
    /** PG の整数/uuid 列が持つ値域。SQLite や他型では undefined。 */
    valueCheck?: "int16" | "int32" | "int64" | "uuid";
    /** 単一列の外部キー。複合 FK は無視する。slug は全モデル確定後に埋まる。 */
    foreignKey?: {
        table: Table;
        column: string;
        slug?: string;
    };
}
export interface ModelMeta {
    table: Table;
    tableName: string;
    pk: FieldMeta;
    /** テーブル定義の順序を保つ。 */
    fields: FieldMeta[];
}
export interface DialectAdapter {
    /** エラーメッセージ用の方言名。 */
    label: string;
    isTable(table: unknown): boolean;
    getConfig(table: Table): {
        primaryKeyColumns: Column[];
        foreignKeys: {
            columns: Column[];
            foreignTable: Table;
            foreignColumns: Column[];
        }[];
    };
}
export declare function introspectTable(table: Table, dialect: Dialect): ModelMeta;
export declare function toSnapshot(meta: ModelMeta): unknown;
//# sourceMappingURL=index.d.ts.map