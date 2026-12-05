import type { Child } from "hono/jsx";
import { type Locale, type Messages } from "../messages.js";
import type { FlashMessage } from "../request/flash.js";
import type { AdminUser } from "../types.js";
export interface PageChrome {
    locale: Locale;
    t: Messages;
    siteTitle: string;
    prefix: string;
    title: string;
    user: AdminUser | null;
    /** 組み込みログインで、ログイン済みのときだけ true。 */
    showLogout: boolean;
    csrfToken: string;
    /** このページの生のパス+クエリ。切替フォームの next。null なら切替を出さない。 */
    currentUrl: string | null;
    flash: FlashMessage[];
    /** 先頭は常に Home -> `${prefix}/`。 */
    breadcrumbs: {
        label: string;
        href?: string;
    }[];
}
export declare function Layout(props: PageChrome & {
    children?: Child;
}): import("hono/jsx/jsx-dev-runtime").JSX.Element;
//# sourceMappingURL=layout.d.ts.map