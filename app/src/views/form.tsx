import type { FormGroup } from "../forms/fields.js";
import { DisplayValue, Widget } from "../forms/widgets.js";
import { Icon } from "./icons.js";
import { Layout, type PageChrome } from "./layout.js";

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

export function FormPage(props: PageChrome & FormPageProps) {
  const { t, csrfToken, groups, values, fieldErrors, formErrors, canSave, deleteHref, displayRow } =
    props;
  const hasErrors = formErrors.length > 0 || Object.keys(fieldErrors).length > 0;
  return (
    <Layout {...props}>
      <h1>{props.title}</h1>
      <form id="model-form" method="post">
        <input type="hidden" name="_csrf" value={csrfToken} />
        {hasErrors ? <p class="errornote">{t.formHasErrors}</p> : null}
        {formErrors.length > 0 ? (
          <ul class="errorlist nonfield">
            {formErrors.map((e) => (
              <li>{e}</li>
            ))}
          </ul>
        ) : null}
        {groups.map((group) => (
          <fieldset class="module">
            {group.title === undefined ? null : <h2>{group.title}</h2>}
            {group.fields.map((field) =>
              field.editable && field.widget === "hidden" ? (
                <Widget
                  field={field}
                  value={values[field.key] ?? ""}
                  error={fieldErrors[field.key]}
                  t={t}
                />
              ) : (
                <div class="form-row" data-field={field.key}>
                  <label for={`id_${field.key}`} class={field.required ? "required" : undefined}>
                    {field.label}
                  </label>
                  {field.editable ? (
                    <Widget
                      field={field}
                      value={values[field.key] ?? ""}
                      error={fieldErrors[field.key]}
                      t={t}
                    />
                  ) : (
                    <DisplayValue
                      field={field}
                      value={displayRow?.[field.key]}
                      timeZone={props.timeZone}
                      t={t}
                    />
                  )}
                </div>
              ),
            )}
          </fieldset>
        ))}
        <div class="submit-row">
          {canSave ? (
            <>
              <button type="submit" name="_save">
                <Icon name="check" />
                {t.save}
              </button>
              <button type="submit" name="_addanother">
                <Icon name="plus" />
                {t.saveAndAddAnother}
              </button>
              <button type="submit" name="_continue">
                <Icon name="pencil" />
                {t.saveAndContinue}
              </button>
            </>
          ) : null}
          {deleteHref === undefined ? null : (
            <a class="deletelink" href={deleteHref}>
              <Icon name="trash" />
              {t.delete}
            </a>
          )}
        </div>
      </form>
    </Layout>
  );
}
