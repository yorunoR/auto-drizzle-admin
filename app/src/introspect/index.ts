// Drizzle の Column プロパティを読む唯一のモジュール。
// ここより上流のコードは FieldMeta / ModelMeta だけを見る。
import { type Column, getTableColumns, getTableName, type Table } from "drizzle-orm";
import { pgAdapter } from "./pg.js";
import { sqliteAdapter } from "./sqlite.js";

export type Dialect = "sqlite" | "postgres";

export type FieldKind =
  | "string"
  | "number"
  | "bigint"
  | "boolean"
  | "date"
  | "json"
  | "enum"
  | "unknown";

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
  foreignKey?: { table: Table; column: string; slug?: string };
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
    foreignKeys: { columns: Column[]; foreignTable: Table; foreignColumns: Column[] }[];
  };
}

const ADAPTERS: Record<Dialect, DialectAdapter> = {
  sqlite: sqliteAdapter,
  postgres: pgAdapter,
};

// Drizzle の列クラス名に依存した表。公開 API では「整数型か」を直接問えないため。
const INTEGER_TYPES = new Set([
  "SQLiteInteger",
  "PgInteger",
  "PgSmallInt",
  "PgBigInt53",
  "PgSerial",
  "PgSmallSerial",
  "PgBigSerial53",
]);

// serial / identity は DB 側が値を生成するので、追加フォームでは入力を出さない。
const PG_SERIAL_TYPES = new Set(["PgSerial", "PgSmallSerial", "PgBigSerial53", "PgBigSerial64"]);

const VALUE_CHECKS: Record<string, NonNullable<FieldMeta["valueCheck"]>> = {
  PgSmallInt: "int16",
  PgSmallSerial: "int16",
  PgInteger: "int32",
  PgSerial: "int32",
  PgBigInt53: "int64",
  PgBigSerial53: "int64",
  PgBigInt64: "int64",
  PgBigSerial64: "int64",
  PgUUID: "uuid",
};

// dataType がそのまま kind になる列。enum は string の特殊形なので別扱い。
const PLAIN_KINDS = new Set(["string", "number", "bigint", "boolean", "date", "json"]);

function kindOf(column: Column): Pick<FieldMeta, "kind" | "enumValues"> {
  const { dataType, enumValues } = column;
  // text({ enum: [...] }) と pgEnum はどちらも dataType "string" + enumValues になる。
  if (dataType === "string" && Array.isArray(enumValues) && enumValues.length > 0) {
    return { kind: "enum", enumValues: [...(enumValues as string[])] };
  }
  if (PLAIN_KINDS.has(dataType)) return { kind: dataType as FieldMeta["kind"] };
  return { kind: "unknown" };
}

/** Column オブジェクトから、テーブル定義上のプロパティ名を逆引きする。 */
function keyOf(columns: Record<string, Column>, column: Column | undefined): string | undefined {
  if (column === undefined) return undefined;
  return Object.keys(columns).find((key) => columns[key] === column);
}

export function introspectTable(table: Table, dialect: Dialect): ModelMeta {
  const adapter = ADAPTERS[dialect];
  const tableName = getTableName(table);
  if (!adapter.isTable(table)) {
    throw new Error(
      `auto-drizzle-admin: table "${tableName}" is not a ${adapter.label} table but dialect is "${dialect}"`,
    );
  }

  const columns = getTableColumns(table);
  const config = adapter.getConfig(table);

  // 主キーの情報源は2つある:
  //   - 列自身の `primary` (integer().primaryKey() のインライン指定)
  //   - テーブル設定の `primaryKeys` (primaryKey({ columns: [...] }) の複合指定)
  // インライン指定では設定側が空、複合指定では列側が false になるので両方マージする。
  const pkColumns = new Set<Column>(config.primaryKeyColumns);
  for (const column of Object.values(columns)) {
    if (column.primary) pkColumns.add(column);
  }
  if (pkColumns.size === 0) {
    throw new Error(`auto-drizzle-admin: table "${tableName}" has no primary key`);
  }
  if (pkColumns.size > 1) {
    const keys = [...pkColumns].map((c) => keyOf(columns, c) ?? c.name).join(", ");
    throw new Error(
      `auto-drizzle-admin: table "${tableName}" has a composite primary key (${keys}); composite keys are not supported`,
    );
  }

  // 複合外部キーは扱わない (単一列のものだけ FieldMeta に載せる)。
  const foreignKeys = new Map<Column, NonNullable<FieldMeta["foreignKey"]>>();
  for (const fk of config.foreignKeys) {
    const [local] = fk.columns;
    const [remote] = fk.foreignColumns;
    if (fk.columns.length !== 1 || local === undefined || remote === undefined) continue;
    const remoteKey = keyOf(getTableColumns(fk.foreignTable), remote);
    if (remoteKey === undefined) continue;
    foreignKeys.set(local, { table: fk.foreignTable, column: remoteKey });
  }

  const fields = Object.entries(columns).map(([key, column]): FieldMeta => {
    const { kind, enumValues } = kindOf(column);
    const isPrimaryKey = pkColumns.has(column);
    const columnType = column.columnType as string;
    const field: FieldMeta = {
      key,
      dbName: column.name,
      kind,
      notNull: column.notNull,
      hasDefault: column.hasDefault,
      isPrimaryKey,
      // SQLite は integer PK が rowid の別名なので自動採番。
      // PG は serial 系と identity 列が自動採番。
      isAutoIncrement:
        isPrimaryKey &&
        (columnType === "SQLiteInteger" ||
          PG_SERIAL_TYPES.has(columnType) ||
          column.generatedIdentity !== undefined),
      isInteger: kind === "number" && INTEGER_TYPES.has(columnType),
      isLongText: kind === "string" && columnType === "PgText",
      // date() は mode によって Date (PgDate) と "YYYY-MM-DD" 文字列 (PgDateString) になる。
      isDateOnly: columnType === "PgDate" || columnType === "PgDateString",
      // identity 列は `generated` が undefined のままなので両方見る。
      isGenerated: column.generated !== undefined || column.generatedIdentity !== undefined,
    };
    const valueCheck = VALUE_CHECKS[columnType];
    if (valueCheck !== undefined) field.valueCheck = valueCheck;
    if (enumValues !== undefined) field.enumValues = enumValues;
    const foreignKey = foreignKeys.get(column);
    if (foreignKey !== undefined) field.foreignKey = foreignKey;
    return field;
  });

  const pk = fields.find((f) => f.isPrimaryKey);
  if (pk === undefined)
    throw new Error(`auto-drizzle-admin: table "${tableName}" has no primary key`);
  return { table, tableName, pk, fields };
}

/** テストやログ用の JSON 化。Table オブジェクトはテーブル名に置き換える。 */
function snapshotField(field: FieldMeta): unknown {
  const { foreignKey, ...rest } = field;
  if (foreignKey === undefined) return rest;
  return { ...rest, foreignKey: { ...foreignKey, table: getTableName(foreignKey.table) } };
}

export function toSnapshot(meta: ModelMeta): unknown {
  return {
    table: meta.tableName,
    tableName: meta.tableName,
    pk: snapshotField(meta.pk),
    fields: meta.fields.map(snapshotField),
  };
}
