import { Icon } from "./icons.js";
import { Layout, type PageChrome } from "./layout.js";

export interface ConfirmActionPageProps {
  modelLabel: string;
  /** 確認後に再送信する `action` フィールドの値。 */
  action: string;
  actionLabel: string;
  /** 組み込みの削除: ページは同じで、印だけが変わる (呼び出し側が削除ラベルを渡す)。 */
  isDelete: boolean;
  items: { pk: string; label: string }[];
  /** 一覧の URL (action フォームの送信先。chrome にモデルの slug は無い)。 */
  listHref: string;
  /** 先頭の "?" を含む現在のクエリ文字列。空なら ""。 */
  backQuery: string;
}

export function ConfirmActionPage(props: PageChrome & ConfirmActionPageProps) {
  const { t, action, actionLabel, isDelete, items, listHref, backQuery, csrfToken } = props;
  return (
    <Layout {...props}>
      <h1>{props.title}</h1>
      <form
        id="action-confirm"
        method="post"
        class={isDelete ? "delete-action" : undefined}
        action={`${listHref}${backQuery}`}
      >
        <input type="hidden" name="_csrf" value={csrfToken} />
        <input type="hidden" name="action" value={action} />
        <input type="hidden" name="_confirm" value="1" />
        {items.map((item) => (
          <input type="hidden" name="_selected" value={item.pk} />
        ))}
        <p class="confirm-text">{t.confirmAction(actionLabel)}</p>
        <ul class="objects">
          {items.map((item) => (
            <li>{item.label}</li>
          ))}
        </ul>
        <div class="submit-row">
          <button type="submit">
            <Icon name={isDelete ? "trash" : "check"} />
            {t.confirmYes}
          </button>
          <a class="button" href={`${listHref}${backQuery}`}>
            <Icon name="x" />
            {t.cancel}
          </a>
        </div>
      </form>
    </Layout>
  );
}
