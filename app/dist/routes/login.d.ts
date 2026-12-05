import { type AdminContext } from "./context.js";
/** `GET|POST ${prefix}/login/` (組み込みモードのみ。external ではこのルートを登録しない)。 */
export declare function loginHandler(c: AdminContext): Promise<Response>;
/** `POST ${prefix}/logout/` (組み込みモードのみ)。 */
export declare function logoutHandler(c: AdminContext): Response;
//# sourceMappingURL=login.d.ts.map