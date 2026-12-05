import { is } from "drizzle-orm";
import { getTableConfig, SQLiteTable } from "drizzle-orm/sqlite-core";
export const sqliteAdapter = {
    label: "SQLite",
    isTable: (table) => is(table, SQLiteTable),
    getConfig(table) {
        const config = getTableConfig(table);
        return {
            primaryKeyColumns: config.primaryKeys.flatMap((pk) => pk.columns),
            // FK は reference() を呼ぶまで対象列が取り出せない。
            foreignKeys: config.foreignKeys.map((fk) => {
                const ref = fk.reference();
                return {
                    columns: ref.columns,
                    foreignTable: ref.foreignTable,
                    foreignColumns: ref.foreignColumns,
                };
            }),
        };
    },
};
//# sourceMappingURL=sqlite.js.map