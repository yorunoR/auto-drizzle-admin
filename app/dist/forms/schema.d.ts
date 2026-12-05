import { z } from "zod";
import type { Messages } from "../messages.js";
import type { FormField, FormMode } from "./fields.js";
export declare function buildZodSchema(fields: FormField[], mode: FormMode): z.ZodObject<z.ZodRawShape>;
/** `data` を解析する。失敗は `t.invalidValue` に写し、フィールドごとに最初の1件だけ。 */
export declare function parseWithSchema(schema: z.ZodObject<z.ZodRawShape>, data: Record<string, unknown>, t: Messages): {
    ok: true;
    data: Record<string, unknown>;
} | {
    ok: false;
    errors: Record<string, string>;
};
//# sourceMappingURL=schema.d.ts.map