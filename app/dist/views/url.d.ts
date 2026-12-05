export type SortState = "asc" | "desc" | "none";
export declare function withQuery(base: string, current: URLSearchParams, changes: Record<string, string | null>): string;
/**
 * 現在の並び順 `state` における `key` のヘッダリンク: none -> `o=key` -> `o=-key` -> `o` 無し
 * (decision 013 item 5)。`o` を置き換えるので他のソートキーは消える。`p` は withQuery が落とす。
 */
export declare function sortHref(base: string, current: URLSearchParams, key: string, state: SortState): string;
//# sourceMappingURL=url.d.ts.map