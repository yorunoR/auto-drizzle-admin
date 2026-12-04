# Phase 1 — introspection

日付: 2026-12-04 / 状態: 完了

## 目的

Drizzle のテーブル定義だけを入力に、列の意味を `FieldMeta` / `ModelMeta` へ正規化する。
以降のすべての層(フォーム・一覧・フィルタ・バリデーション)はこの形しか見ない。

## 成果物

- `src/introspect/index.ts` — 型定義、`introspectTable`、`toSnapshot`、方言ごとの分類表
- `src/introspect/sqlite.ts` — `getTableConfig` の SQLite 版アダプタ
- `src/introspect/pg.ts` — PostgreSQL 版アダプタ
- `test/fixtures/schema-sqlite.ts` / `schema-pg.ts` — 全型を網羅する検証用スキーマ
- `test/introspect.sqlite.test.ts` / `introspect.pg.test.ts` — 17 テスト

## 実測で分かったこと

1. **主キーの情報源は2つある。** `integer().primaryKey()` のインライン指定では
   `getTableConfig().primaryKeys` が空配列で、列側の `column.primary` が true になる。
   逆に `primaryKey({ columns: [...] })` の複合指定では列側が false で設定側に入る。
   両方をマージしないと、片方の書き方で「主キーなし」と誤判定する。
2. **`pg date()` の既定は string モード**(`PgDateString`, `dataType: "string"`)。
   `mode: "date"` を明示したときだけ `PgDate` / `dataType: "date"` になる。
   「date() は Date を返す」という直感は 0.45.3 では成り立たない。
3. **identity 列は `generated` が undefined** で、`generatedIdentity: {type:"always"|"byDefault"}`
   に入る。両方見ないと生成列を取りこぼす。
4. **identity でも主キーでなければ自動採番扱いにしない。** `isAutoIncrement` は
   「PK かつ (SQLite integer | PG serial | identity)」が正しい。行のキーにならない列を
   自動採番として扱うと、追加フォームから入力を消してしまう。
5. **外部キーは `fk.reference()` を呼ばないと列が取れない。** 複合 FK は無視する仕様。
   参照先のキー名は参照先テーブルの `getTableColumns` から逆引きする。
6. **enum は SQLite の `text({enum})` も PG の `pgEnum` も同じ経路**
   (`dataType === "string"` かつ `enumValues` 非空)。
7. **SQLite の integer PK は `hasDefault: true`。** rowid の別名だから。

## 決定

- 方言判定は `is(table, SQLiteTable)` / `is(table, PgTable)`(公開API)。
- 列種別の細分(`isInteger` / `isLongText` / `isDateOnly` / `valueCheck`)は
  `column.columnType` の文字列で判定する。公開APIに代替がないため。
- `DialectAdapter` を挟み、Drizzle の内部に触るコードを sqlite.ts / pg.ts の2ファイルに閉じ込める。

## 参照実装との差分

なし。`toSnapshot` の出力形状を参照実装の
`test/__snapshots__/introspect.sqlite.test.ts.snap` と突き合わせ、キー名・値とも一致を確認した。

## 弱点として認識しておくこと

`columnType` の文字列集合(`SQLiteInteger`, `PgSerial`, `PgDateString` …)に依存している。
drizzle-orm のマイナー更新でクラス名が変われば静かに壊れる。壊れた場合は
「型が unknown になる」「日付が文字列扱いになる」形で現れる。テストで検出する。

## 次のフェーズへ進む条件

- `pnpm test` 17 passed / `typecheck` / `lint` / `build` がすべて通る
- 主キー2経路・enum・FK・identity・date モードの5点を説明できること

## 未解決の疑問

- 特になし
