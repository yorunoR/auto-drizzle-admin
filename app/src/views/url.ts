// 一覧ページの URL 組み立て。クエリ文字列が q, p, o, f_<key> を運び、
// リンクは1つだけ変えて残りを保つ。

export type SortState = "asc" | "desc" | "none";

export function withQuery(
  base: string,
  current: URLSearchParams,
  changes: Record<string, string | null>,
): string {
  const params = new URLSearchParams(current);
  for (const [key, value] of Object.entries(changes)) {
    if (value === null) params.delete(key);
    else params.set(key, value);
  }
  // 検索・フィルタ・並び順を変えたら、古いページ番号は持ち越さない (decision 013 item 6)。
  if (!Object.hasOwn(changes, "p")) params.delete("p");
  const query = params.toString();
  return query === "" ? base : `${base}?${query}`;
}

/**
 * 現在の並び順 `state` における `key` のヘッダリンク: none -> `o=key` -> `o=-key` -> `o` 無し
 * (decision 013 item 5)。`o` を置き換えるので他のソートキーは消える。`p` は withQuery が落とす。
 */
export function sortHref(
  base: string,
  current: URLSearchParams,
  key: string,
  state: SortState,
): string {
  const next = state === "none" ? key : state === "asc" ? `-${key}` : null;
  return withQuery(base, current, { o: next });
}
