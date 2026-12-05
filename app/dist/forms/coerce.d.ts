import type { Messages } from "../messages.js";
import type { FormBody } from "../types.js";
import type { FormField, FormMode } from "./fields.js";
export type { FormBody };
export declare function coerceForm(fields: FormField[], body: FormBody, mode: FormMode, timeZone: string, t: Messages): {
    data: Record<string, unknown>;
    errors: Record<string, string>;
};
/** 失敗したフォームを描き直すための、編集可能な列の送信文字列。 */
export declare function rawValues(fields: FormField[], body: FormBody): Record<string, string>;
//# sourceMappingURL=coerce.d.ts.map