export function can(model, perm, user) {
    return model.permissions[perm](user);
}
/** 4つのうち1つでも持っていれば true。持っていなければモデル自体が見えない。 */
export function canAny(model, user) {
    return ["view", "add", "change", "delete"].some((perm) => can(model, perm, user));
}
/** カスタムアクションは change、組み込みの delete_selected は delete を要求する。 */
export const ACTION_PERMISSION = "change";
//# sourceMappingURL=permissions.js.map