import { type PageChrome } from "./layout.js";
export interface LoginPageProps {
    /** safeNext を通した後の値。 */
    next: string;
    username: string;
    error?: string;
}
export declare function LoginPage(props: PageChrome & LoginPageProps): import("hono/jsx/jsx-dev-runtime").JSX.Element;
//# sourceMappingURL=login.d.ts.map