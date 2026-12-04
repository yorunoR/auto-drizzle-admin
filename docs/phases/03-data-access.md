# Phase 3 — データアクセス

日付: 2026-12-04 / 状態: 完了

## 目的

`ResolvedModel` のメタデータだけを頼りに、行の読み書き・検索・フィルタ・ソート・ページングを行う。
画面はまだ無いので、DB を直接叩くテストで検証する。

## 成果物

- `src/data/db.ts` — `AdminConfig.db` (unknown) を構造的型にキャストする唯一の場所
- `src/data/query.ts` — 純粋な条件ビルダー (search / filters / orderBy) と値のパース
- `src/data/repository.ts` — CRUD と一覧取得
- `src/data/errors.ts` — DB エラーの分類とログ用文字列
- `src/time.ts` — **完成** (`zonedParts` / `zonedToInstant` / パース / 整形 / プリセット範囲)
- `test/helpers/db.ts` — in-memory SQLite + DDL + シード
- `test/repository.test.ts` / `query.test.ts` / `errors.test.ts` / `time.test.ts`

## 実測で分かったこと

1. **SQLite の `LIKE` には既定のエスケープ文字が無い。** `ESCAPE '\'` を明示しないと
   `%` と `_` を検索語に含めたときにワイルドカードとして解釈される。
   drizzle の `like()` は ESCAPE を出力しないので、`sql` テンプレートで書く必要がある。
2. **PostgreSQL では uuid / numeric / date / enum に `ilike` 演算子が無い。**
   検索列を `::text` にキャストしてから比較する。
3. **`DrizzleQueryError` はドライバのエラーを `cause` に包む。** 分類は `cause` を
   最大5階層まで辿らないと `code` に到達しない。メッセージには SQL と束縛パラメータが
   入っているので、ログにも画面にも出してはいけない。
4. **`returning()` は SQLite でも動く**(3.35 以降の RETURNING)。insert/update/delete の
   戻り値に使えるので、別途 SELECT を投げなくて済む。
5. **drizzle は空の `set()` を拒否する。** 更新項目が0件のときは「読み取り」に倒す。
6. **不正なキー文字列は SQL に到達させない。** `parsePk` が `null` を返したら問い合わせ自体を
   やめる。`Number("abc")` の `NaN` を WHERE に流すと、方言によっては全件一致や例外になる。

## 決定

- **`time.ts` を Phase 3 で完成させた。** 日付フィルタ (`today` / `past7` / `month` / `year`) が
  タイムゾーン計算に依存するため、Phase 10 まで待てない。Phase 10 では `messages.ts` と整形の
  残りだけを扱う。
- **テスト用フィクスチャを参照実装と同型にした** (`authors` / `articles` / `kv` + 同じ DDL)。
  後で参照実装のテストを仕様として流用するときに差分が出にくい。
- **PGlite はまだ入れない。** Phase 3 は SQLite のみで検証する。PG 固有の分岐
  (`::text` キャスト、`valueCheck`) はコード上は実装済みだが、実行検証は未実施。

## 参照実装との差分

- なし(実装は同等)。ただしテストは自作で、SQLite のみを対象にしている。

## テストで踏んだこと

今回は一発で通り、実装の誤りは無かった。ただし `describe` の外で `setup()` を呼ぶと
DB が共有されて順序依存になるため、`beforeEach` / `afterEach` で毎回作り直している。

## 次のフェーズへ進む条件

- 163 テスト / typecheck / lint / build が通る
- 「なぜ検索語をエスケープするのか」「なぜ DB エラーのメッセージを読まないのか」を説明できる

## 未解決の疑問

- PG 側の実行検証(PGlite)。Phase 11 の総合検証でまとめて行うか、必要になった時点で追加する。
