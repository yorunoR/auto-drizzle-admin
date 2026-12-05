import { z } from "zod";
function baseType(field) {
    const { meta } = field;
    switch (meta.kind) {
        case "number":
            return meta.isInteger ? z.number().int() : z.number();
        case "bigint":
            return z.bigint();
        case "boolean":
            return z.boolean();
        case "date":
            return z.date();
        case "json":
            return z.unknown();
        case "enum":
            return z.enum((meta.enumValues ?? []));
        default:
            // 日付のみの文字列も含む: 書式は coerce が既に検査済み。
            return z.string();
    }
}
export function buildZodSchema(fields, mode) {
    const shape = {};
    for (const field of fields) {
        if (!field.editable)
            continue;
        const { meta } = field;
        let type = baseType(field);
        if (!meta.notNull)
            type = type.nullable();
        if (mode === "add" && meta.notNull && meta.hasDefault)
            type = type.optional();
        // coerce は変更時の空の password を省く (decision 037)。
        if (mode === "change" && field.widget === "password")
            type = type.optional();
        shape[field.key] = type;
    }
    return z.object(shape);
}
/** `data` を解析する。失敗は `t.invalidValue` に写し、フィールドごとに最初の1件だけ。 */
export function parseWithSchema(schema, data, t) {
    const result = schema.safeParse(data);
    if (result.success)
        return { ok: true, data: result.data };
    const errors = {};
    for (const issue of result.error.issues) {
        const key = issue.path[0];
        // zod 自身のメッセージは決して出さない。
        if (typeof key === "string" && !(key in errors))
            errors[key] = t.invalidValue;
    }
    return { ok: false, errors };
}
//# sourceMappingURL=schema.js.map