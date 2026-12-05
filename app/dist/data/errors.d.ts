export type DbErrorKind = "unique" | "foreignKey" | "notNull" | "other";
export declare function classifyDbError(err: unknown): DbErrorKind;
/** `"<kind> <name> <code>"` だけ。メッセージ・SQL・パラメータは決して含めない。 */
export declare function describeForLog(err: unknown): string;
/** Drizzle のクエリ失敗、または文字列の code を持つもの。err.name では判定しない。 */
export declare function isDbError(err: unknown): boolean;
//# sourceMappingURL=errors.d.ts.map