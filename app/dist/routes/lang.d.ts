import type { AdminContext } from "./context.js";
/**
 * `POST ${prefix}/_lang/` (両モード)。
 * Origin とトークンの検査の後に走り、authGuard が除外するので user は null でもよい。
 * リダイレクト先は `lang` が正しいかどうかに依存しない。
 */
export declare function langHandler(c: AdminContext): Response;
//# sourceMappingURL=lang.d.ts.map