import type { Admin, AdminConfig, AdminState, ResolvedModel } from "./types.js";
/**
 * 設定を検証して正規化する。テスト用にエクスポートしているが、src/index.ts からは公開しない。
 */
export declare function resolveConfig(config: AdminConfig): AdminState["config"];
/** テスト用。src/index.ts からは公開しない。 */
export declare function resolvedModels(admin: Admin): ReadonlyMap<string, ResolvedModel>;
export declare function createAdmin(config: AdminConfig): Admin;
//# sourceMappingURL=admin.d.ts.map