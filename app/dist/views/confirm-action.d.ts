import { type PageChrome } from "./layout.js";
export interface ConfirmActionPageProps {
    modelLabel: string;
    /** 確認後に再送信する `action` フィールドの値。 */
    action: string;
    actionLabel: string;
    /** 組み込みの削除: ページは同じで、印だけが変わる (呼び出し側が削除ラベルを渡す)。 */
    isDelete: boolean;
    items: {
        pk: string;
        label: string;
    }[];
    /** 一覧の URL (action フォームの送信先。chrome にモデルの slug は無い)。 */
    listHref: string;
    /** 先頭の "?" を含む現在のクエリ文字列。空なら ""。 */
    backQuery: string;
}
export declare function ConfirmActionPage(props: PageChrome & ConfirmActionPageProps): import("hono/jsx/jsx-dev-runtime").JSX.Element;
//# sourceMappingURL=confirm-action.d.ts.map