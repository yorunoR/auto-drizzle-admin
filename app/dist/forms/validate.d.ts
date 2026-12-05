import type { Messages } from "../messages.js";
import type { ResolvedModel } from "../types.js";
import { type FormBody } from "./coerce.js";
import type { FormField, FormMode } from "./fields.js";
export type ValidationResult = {
    ok: true;
    data: Record<string, unknown>;
} | {
    ok: false;
    fieldErrors: Record<string, string>;
    formErrors: string[];
    values: Record<string, string>;
};
export declare function validateSubmission(args: {
    model: ResolvedModel;
    fields: FormField[];
    body: FormBody;
    mode: FormMode;
    timeZone: string;
    t: Messages;
}): Promise<ValidationResult>;
//# sourceMappingURL=validate.d.ts.map