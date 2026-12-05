import { type PageChrome } from "./layout.js";
import type { SortState } from "./url.js";
export interface Cell {
    text: string;
    /** change ページへのリンク (listDisplayLinks) か FK リンク。 */
    href?: string;
    /** 素の boolean 値のときに入る。`text` の代わりに `BooleanMark` で描く (decision 039)。 */
    bool?: boolean;
}
export interface ListPageProps {
    model: {
        slug: string;
        label: string;
    };
    columns: {
        key: string;
        sort: SortState;
        sortHref: string | null;
    }[];
    rows: {
        pk: string;
        cells: Cell[];
    }[];
    /** null なら検索欄を出さない。 */
    q?: string | null;
    filters: {
        key: string;
        choices: {
            label: string;
            href: string;
            selected: boolean;
        }[];
    }[];
    actions: {
        name: string;
        label: string;
    }[];
    canAdd: boolean;
    page: number;
    pages: number;
    total: number;
    pageHref: (n: number) => string;
    /** 先頭の "?" を含む現在のクエリ文字列。空なら ""。 */
    backQuery: string;
}
export declare function ListPage(props: PageChrome & ListPageProps): import("hono/jsx/jsx-dev-runtime").JSX.Element;
//# sourceMappingURL=list.d.ts.map