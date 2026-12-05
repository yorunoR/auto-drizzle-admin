import type { FieldMeta } from "../introspect/index.js";
import type { ResolvedModel, WidgetType } from "../types.js";
/**
 * `options.widgets` で上書きできる widget。列の種類ごとに許可されたものだけ。
 * 上から順に評価するので、外部キーを kind より先に見る点が重要。
 */
export declare function allowedWidgets(meta: FieldMeta): readonly WidgetType[];
export type FormMode = "add" | "change";
export type Choice = {
    value: string;
    label: string;
};
export interface FormField {
    key: string;
    /** v1 に verbose name は無いので、ラベルはキーそのもの。 */
    label: string;
    meta: FieldMeta;
    widget: WidgetType;
    /** false なら表示専用で、リクエスト本文からは決して読まない。 */
    editable: boolean;
    /** UI の目印だけ。実際の必須判定は coerce が行う。 */
    required: boolean;
    /** select widget のみ。nullable なら先頭に空の選択肢が付く。 */
    choices?: Choice[];
    /** 選択肢が多すぎる FK: 参照先の一覧ページへのリンク。 */
    fkFallbackHref?: string;
}
export interface FormGroup {
    title?: string;
    fields: FormField[];
}
export declare const EMPTY_CHOICE: Choice;
export declare function buildFormGroups(args: {
    model: ResolvedModel;
    mode: FormMode;
    canChange: boolean;
    prefix: string;
    /** フィールドキー → 選択肢。参照先モデルが登録済みの FK 列のみ。 */
    fkChoices: ReadonlyMap<string, Choice[] | "tooMany" | "noView">;
    refSlugOf: (key: string) => string | undefined;
}): FormGroup[];
export declare function editableFields(groups: FormGroup[]): FormField[];
//# sourceMappingURL=fields.d.ts.map