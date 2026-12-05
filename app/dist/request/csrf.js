export const CSRF_FIELD = "_csrf";
// 長さだけは漏れるが、全長を比較する定数時間比較。
export function tokensEqual(a, b) {
    if (a.length !== b.length)
        return false;
    let diff = 0;
    for (let i = 0; i < a.length; i++) {
        diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    }
    return diff === 0;
}
//# sourceMappingURL=csrf.js.map