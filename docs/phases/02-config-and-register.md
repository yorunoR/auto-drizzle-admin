# Phase 2 — 設定と登録

日付: 2026-12-04 / 状態: 完了

## 目的

利用者が書いた設定とオプションを、検証済み・デフォルト埋め済みの `ResolvedModel` に変換する。
以降のルート層は「生のオプション」を一切見ず、この解決済みの形だけを見る。

## 成果物

- `src/types.ts` — 公開型 (AdminConfig, ModelAdminOptions, Admin …) と内部型 (ResolvedModel, AdminState)
- `src/admin.ts` — resolveConfig / resolveModel / resolveForeignKeys / createAdmin
- `src/forms/fields.ts` — `allowedWidgets` のみ (フォーム本体は Phase 8)
- `src/time.ts` — `resolveTimeZone` のみ (残りは Phase 10)
- `src/limits.ts` — `MAX_SELECTED = 500`
- `src/routes/index.ts` — `buildApp` のプレースホルダ (Phase 5 で置き換え)
- `src/index.ts` — `createAdmin` と公開型の公開
- `test/config.test.ts` (43) / `test/register.test.ts` (45) / `test/smoke.test.ts`

## 検証の二段階

| 段階 | タイミング | 分かること |
|---|---|---|
| 登録時 | `register()` | 列名の存在、slug、オプション同士の整合、widget の妥当性、listPerPage |
| 確定時 | 初回 `admin.app` / `admin.fetch` | FK の参照先 slug、FK を使う listFilter と select widget の可否 |

後段が遅延するのは、参照先テーブルが登録済みかどうかが全登録完了まで分からないため。
`finalize()` は冪等で、失敗しても確定しないので次のアクセスで同じエラーが再び出る。

## 決定

1. **`basePath: "/"` は `""` に正規化する。** `${prefix}/x` が `//x` になるのを防ぐ。
2. **`publicOrigin` は生の文字列で `?`/`#` を先に拒否する。** `new URL()` は空の `?` を落とすため、
   URL に通してからでは検出できない。
3. **`toString` は `Object.hasOwn` で判定する。** `options.toString ?? ...` だと未指定時に
   `Object.prototype.toString` を拾ってしまう。
4. **`listFilter` の可否は列の型だけで決める**(`isPlainFilter`)が、FK は追加で参照先の登録を要求する。
5. **権限の継承**: `add`/`change`/`delete` が未設定なら `view` と同じ関数になる。
   `view` だけ false にするとモデル全体が閉じる。
6. **`register()` は widget の妥当性を `allowedWidgets` で先に検証し、その後で password の制約を見る。**
   順序が逆だと「kind として不正」なのか「password だから不正」なのかが変わる。

## 参照実装との差分

- `MAX_SELECTED` を `routes/actions.ts` ではなく `src/limits.ts` に置いた。Phase 2 時点でルート層が
  存在しないため。Phase 9 で routes/actions.ts ができたら、そちらから limits.ts を参照する。
- `buildApp` は現時点では何もしない `Hono` を返すプレースホルダ。Phase 5 で置き換える。
- `src/forms/fields.ts` は `allowedWidgets` だけ。`buildFormGroups` などは Phase 8。
- `src/time.ts` は `resolveTimeZone` だけ。Phase 10 で残りを追加する。

上記以外のメッセージ・正規化規則・検証順序は参照実装と一致させた。

## テストで踏んだ誤り (実装ではなくテスト側)

1. PG の `noPk` を SQLite の admin に登録していて、期待した「主キーなし」ではなく
   「方言違い」が出た。フィクスチャの取り違え。
2. `fields` と `fieldsets` を同時に渡して exclude を試していた。仕様上その組み合わせ自体が
   エラーなので、テストを2つに分けた。
3. password widget を数値主キーに付けて検証していたが、`allowedWidgets` の検証が先に走るため
   「widget が許可されていない」が返る。文字列主キーのテーブル (`slugged`) を足して検証した。

3番目は実装の順序が仕様通りであることの確認にもなった。

## 次のフェーズへ進む条件

- 107 テスト / typecheck / lint / build が通る
- 「登録時と確定時で何が違うか」「なぜ finalize が遅延するか」を説明できる

## 未解決の疑問

- なし
