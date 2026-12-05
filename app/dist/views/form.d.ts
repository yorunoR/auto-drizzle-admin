import type { FormGroup } from "../forms/fields.js";
import { type PageChrome } from "./layout.js";
export interface FormPageProps {
    groups: FormGroup[];
    /** フィールドキー → フォームの文字列 (`toFormValue` で変換済みか、リクエストからそのまま)。 */
    values: Record<string, string>;
    fieldErrors: Record<string, string>;
    formErrors: string[];
    /** false なら読み取り専用で描く: 保存ボタンを出さない。 */
    canSave: boolean;
    deleteHref?: string;
    /** 表示専用フィールド用の、保存済みの行。 */
    displayRow?: Record<string, unknown>;
    /** 表示専用の日時を出すタイムゾーン。 */
    timeZone: string;
}
export declare function FormPage(props: PageChrome & FormPageProps): import("hono/jsx/jsx-dev-runtime").JSX.Element;
//# sourceMappingURL=form.d.ts.map