import type { AdminUser, ResolvedModel } from "../types.js";
export type Perm = "view" | "add" | "change" | "delete";
export declare function can(model: ResolvedModel, perm: Perm, user: AdminUser): boolean;
/** 4つのうち1つでも持っていれば true。持っていなければモデル自体が見えない。 */
export declare function canAny(model: ResolvedModel, user: AdminUser): boolean;
/** カスタムアクションは change、組み込みの delete_selected は delete を要求する。 */
export declare const ACTION_PERMISSION: Perm;
//# sourceMappingURL=permissions.d.ts.map