# Phase 7 — 一覧ページ

日付: 2026-12-05 / 状態: 完了

## 目的

`GET ${prefix}/:model/` で、検索・フィルタ・並び替え・ページ送りの効いた表を返す。
このフェーズで「状態は全部 URL に置く」という設計が確定する。サーバーは一切覚えない。

## 成果物

- `src/views/url.ts`(34行)— `withQuery` / `sortHref` / `SortState`
- `src/views/format.ts`(94行)— `formatCell` / `cellBoolean` / `formatValue` / `TRUNCATE_AT`
- `src/views/list.tsx`(191行)— `ListPage`、`pageWindow`、`Paginator`
- `src/routes/list.ts`(259行)— `listHandler`
- `src/routes/index.ts` — `app.get("/:model/", listHandler)` を catchAll の上に追加
- `test/{url,format,list}.test.ts`(10 / 25 / 24 ケース)

## URL が持つ状態

```
q         検索語 (200 コードポイント上限、NUL 除去、前後空白除去)
f_<key>   フィルタ (boolean: 1/0、enum: 値、date: プリセット、FK: 参照先の PK)
o         並び順 (key / -key、カンマ区切り)
p         ページ (1 始まり)
```

リンクは1つだけ変えて残りを保つ。その唯一の実装が `withQuery`。

```ts
const params = new URLSearchParams(current);
for (const [key, value] of Object.entries(changes)) { ... }
if (!Object.hasOwn(changes, "p")) params.delete("p");
```

`p` を落とす条件が「`changes` に `p` が無いこと」なのが要点。`p` 自身を変えるときだけ残す。

## 表示の優先順位

`formatCell` は `leadingRule` で規則 0-3 を先に決め、どれも当たらなければ `formatValue` に落ちる。

```
0 masked      password widget → "********" (値は HTML に出さない)
1 formatter   利用者の関数。出力はそのまま (エスケープも切らない)
2 null        null / undefined → "-"
3 fkLabel     FK の参照先ラベル
4-10          型ごとの既定 (boolean ✓✗、date-only は UTC 暦日、timestamp は TZ 整形、json、…)
```

`cellBoolean` は同じ `leadingRule` を通して「規則 4 が最初に当たったか」だけを見る。だから
formatter や fkLabel がある列では ✓/✗ にならず、文字列のまま出る。判定を2箇所に書かないための分離。

## 決定

1. **FK ラベルは列ごとに `getMany` 1回。** 行ごとに引くと 50行 × 列数。`loadFkLabels` が
   `listDisplay` の FK 列だけをまとめて引く。formatter のある列は対象外(ラベルを使わないため)。
2. **見えない FK は生値だけ。** 参照先モデルに view 権限が無い利用者には、ラベルもリンクも
   フィルタも出さない(`hiddenFkKeys`、decision 034)。存在を漏らさないため。
3. **並び替えから password 列を除外。** `o` の許可リスト・セル・ヘッダの3箇所が同じ `masked`
   集合を見る。1箇所でも漏れると列名から値の傾向が読める。
4. **未知の `o` は黙って捨てる。** `listDisplay` に無いキー、重複、password 列は無視し、
   既定の並び順に戻る。400 にはしない。
5. **フィルタの「すべて」は常に先頭。** 値が未知(存在しない enum など)でも「すべて」が
   選択状態に見える。FK の選択肢は参照先モデルの既定順で最大200件(`FK_FILTER_LIMIT`)。
6. **ページ番号は `1..pages` の窓を5つ。** 範囲外の `p` は 200 で空の表を返す(404 にしない)。

## テストで固定したこと

```
default order = ordering [-name]            dave, carol, bob, alice
q のワイルドカード                          % → "Rate 100% done" のみ、_ → "snake_case" のみ
searchFields が空                          検索フォーム自体を出さず、q を無視
q の正規化                                  NUL 除去 / trim / 200 コードポイント / 絵文字を割らない
header の循環                               none → o=key → o=-key → o なし
ページリセット                              q・f_*・o を変えたリンクに p が残らない
N+1 なし (参照実装のテスト)                 30行でも3行でもクエリ数が同じ
権限なしモデル                              404 (view が false)
formatter が投げる                          500 + メッセージをログ、検索語はログに出さない
```

## 参照実装との差分

- 参照実装の `test/list.test.ts`(630行)は `parse5` で DOM を組んで検証する。こちらは
  `parse5` を依存に足さず、決まった形の markup を正規表現で読む(24ケースに絞った)。
  N+1 のクエリ数テストは参照実装のフィクスチャ(クエリカウンタ)が前提なので移植していない。
- `SELECT_ALL_SCRIPT` のハッシュは Phase 5 で固定済み。一覧ページはそれを `<script>` に置くだけ。
- 参照実装が pg 専用で試す「date プリセット」「int4 超過」は、SQLite フィクスチャの範囲では
  再現しないため未移植。

## 動作確認 (実サーバー)

```
GET /admin/authors/?q=a&o=-name&f_active=1
  → <td>4</td><td>dave@example.com</td><td>viewer</td>
    <td>2</td><td>bob@example.com</td><td>editor</td>
    <td>1</td><td>alice@example.com</td><td>admin</td>
  → <span class="this-page">1</span>
  → <span class="result-count">3 results</span>
```

## 次のフェーズへ進む条件

- 298 テスト / typecheck / lint / build が通る
- `q`・`f_*`・`o`・`p` の解釈と、リンク生成の規則を自分の言葉で説明できる

## 未解決の疑問

- なし
