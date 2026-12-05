// Drizzle の Column プロパティを読む唯一のモジュール。
// ここより上流のコードは FieldMeta / ModelMeta だけを見る。
import { getTableColumns, getTableName } from "drizzle-orm";
import { pgAdapter } from "./pg.js";
import { sqliteAdapter } from "./sqlite.js";
const ADAPTERS = {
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
const VALUE_CHECKS = {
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
function kindOf(column) {
    const { dataType, enumValues } = column;
    // text({ enum: [...] }) と pgEnum はどちらも dataType "string" + enumValues になる。
    if (dataType === "string" && Array.isArray(enumValues) && enumValues.length > 0) {
        return { kind: "enum", enumValues: [...enumValues] };
    }
    if (PLAIN_KINDS.has(dataType))
        return { kind: dataType };
    return { kind: "unknown" };
}
/** Column オブジェクトから、テーブル定義上のプロパティ名を逆引きする。 */
function keyOf(columns, column) {
    if (column === undefined)
        return undefined;
    return Object.keys(columns).find((key) => columns[key] === column);
}
export function introspectTable(table, dialect) {
    const adapter = ADAPTERS[dialect];
    const tableName = getTableName(table);
    if (!adapter.isTable(table)) {
        throw new Error(`auto-drizzle-admin: table "${tableName}" is not a ${adapter.label} table but dialect is "${dialect}"`);
    }
    const columns = getTableColumns(table);
    const config = adapter.getConfig(table);
    // 主キーの情報源は2つある:
    //   - 列自身の `primary` (integer().primaryKey() のインライン指定)
    //   - テーブル設定の `primaryKeys` (primaryKey({ columns: [...] }) の複合指定)
    // インライン指定では設定側が空、複合指定では列側が false になるので両方マージする。
    const pkColumns = new Set(config.primaryKeyColumns);
    for (const column of Object.values(columns)) {
        if (column.primary)
            pkColumns.add(column);
    }
    if (pkColumns.size === 0) {
        throw new Error(`auto-drizzle-admin: table "${tableName}" has no primary key`);
    }
    if (pkColumns.size > 1) {
        const keys = [...pkColumns].map((c) => keyOf(columns, c) ?? c.name).join(", ");
        throw new Error(`auto-drizzle-admin: table "${tableName}" has a composite primary key (${keys}); composite keys are not supported`);
    }
    // 複合外部キーは扱わない (単一列のものだけ FieldMeta に載せる)。
    const foreignKeys = new Map();
    for (const fk of config.foreignKeys) {
        const [local] = fk.columns;
        const [remote] = fk.foreignColumns;
        if (fk.columns.length !== 1 || local === undefined || remote === undefined)
            continue;
        const remoteKey = keyOf(getTableColumns(fk.foreignTable), remote);
        if (remoteKey === undefined)
            continue;
        foreignKeys.set(local, { table: fk.foreignTable, column: remoteKey });
    }
    const fields = Object.entries(columns).map(([key, column]) => {
        const { kind, enumValues } = kindOf(column);
        const isPrimaryKey = pkColumns.has(column);
        const columnType = column.columnType;
        const field = {
            key,
            dbName: column.name,
            kind,
            notNull: column.notNull,
            hasDefault: column.hasDefault,
            isPrimaryKey,
            // SQLite は integer PK が rowid の別名なので自動採番。
            // PG は serial 系と identity 列が自動採番。
            isAutoIncrement: isPrimaryKey &&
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
        if (valueCheck !== undefined)
            field.valueCheck = valueCheck;
        if (enumValues !== undefined)
            field.enumValues = enumValues;
        const foreignKey = foreignKeys.get(column);
        if (foreignKey !== undefined)
            field.foreignKey = foreignKey;
        return field;
    });
    const pk = fields.find((f) => f.isPrimaryKey);
    if (pk === undefined)
        throw new Error(`auto-drizzle-admin: table "${tableName}" has no primary key`);
    return { table, tableName, pk, fields };
}
/** テストやログ用の JSON 化。Table オブジェクトはテーブル名に置き換える。 */
function snapshotField(field) {
    const { foreignKey, ...rest } = field;
    if (foreignKey === undefined)
        return rest;
    return { ...rest, foreignKey: { ...foreignKey, table: getTableName(foreignKey.table) } };
}
export function toSnapshot(meta) {
    return {
        table: meta.tableName,
        tableName: meta.tableName,
        pk: snapshotField(meta.pk),
        fields: meta.fields.map(snapshotField),
    };
}
//# sourceMappingURL=index.js.map