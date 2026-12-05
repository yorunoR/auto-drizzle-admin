import type { Messages } from "../messages.js";
import type { FormField } from "./fields.js";
/**
 * 保存値 → input に出す文字列。選択は widget ではなく `meta` だけで行う。だから日付列に
 * `text` を上書きしても日付文字列が出る (decisions 019, 021)。
 */
export declare function toFormValue(field: FormField, value: unknown, timeZone: string): string;
export declare function DisplayValue(props: {
    field: FormField;
    value: unknown;
    timeZone: string;
    t: Messages;
}): import("hono/jsx/jsx-dev-runtime").JSX.Element;
export declare function Widget(props: {
    field: FormField;
    value: string;
    error?: string;
    t: Messages;
}): import("hono/jsx/jsx-dev-runtime").JSX.Element;
//# sourceMappingURL=widgets.d.ts.map