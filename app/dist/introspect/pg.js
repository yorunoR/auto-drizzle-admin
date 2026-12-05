import { is } from "drizzle-orm";
import { getTableConfig, PgTable } from "drizzle-orm/pg-core";
export const pgAdapter = {
    label: "PostgreSQL",
    isTable: (table) => is(table, PgTable),
    getConfig(table) {
        const config = getTableConfig(table);
        return {
            primaryKeyColumns: config.primaryKeys.flatMap((pk) => pk.columns),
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
//# sourceMappingURL=pg.js.map