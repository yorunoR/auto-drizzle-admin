import type { AdminUser, ResolvedModel } from "../types.js";

export type Perm = "view" | "add" | "change" | "delete";

export function can(model: ResolvedModel, perm: Perm, user: AdminUser): boolean {
  return model.permissions[perm](user);
}

/** 4つのうち1つでも持っていれば true。持っていなければモデル自体が見えない。 */
export function canAny(model: ResolvedModel, user: AdminUser): boolean {
  return (["view", "add", "change", "delete"] as const).some((perm) => can(model, perm, user));
}

/** カスタムアクションは change、組み込みの delete_selected は delete を要求する。 */
export const ACTION_PERMISSION: Perm = "change";
