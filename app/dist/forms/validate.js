import { coerceForm, rawValues } from "./coerce.js";
import { buildZodSchema, parseWithSchema } from "./schema.js";
export async function validateSubmission(args) {
    const { model, fields, body, mode, timeZone, t } = args;
    const fail = (fieldErrors, formErrors = []) => ({
        ok: false,
        fieldErrors,
        formErrors,
        values: rawValues(fields, body),
    });
    const coerced = coerceForm(fields, body, mode, timeZone, t);
    if (Object.keys(coerced.errors).length > 0)
        return fail(coerced.errors);
    const parsed = parseWithSchema(buildZodSchema(fields, mode), coerced.data, t);
    if (!parsed.ok)
        return fail(parsed.errors);
    // `validate` が投げるのは実装の誤りなので、意図的に捕まえない (-> 500)。
    const returned = await model.validate?.(parsed.data, { mode });
    if (returned && Object.keys(returned).length > 0) {
        const editable = new Set(fields.filter((f) => f.editable).map((f) => f.key));
        const fieldErrors = {};
        const formErrors = [];
        for (const [key, message] of Object.entries(returned)) {
            if (editable.has(key))
                fieldErrors[key] = message;
            else
                formErrors.push(message);
        }
        return fail(fieldErrors, formErrors);
    }
    return { ok: true, data: parsed.data };
}
//# sourceMappingURL=validate.js.map