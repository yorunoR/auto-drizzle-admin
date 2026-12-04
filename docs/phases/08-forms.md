# Phase 8 — 追加/変更フォーム

日付: 2026-12-05 / 状態: 完了

## 目的

保存された行と、ブラウザが送ってくる文字列の間を埋める。1つの値について「表示 → 送信 → 解釈 →
検証 → 保存」の5段階があり、そのどこで widget を見て、どこで列の型だけを見るかを確定させる。

## 成果物

- `src/forms/fields.ts`(36 → 176行)— `FormField` / `buildFormGroups` / `editabilityOf`
- `src/forms/widgets.tsx`(130行)— `toFormValue` / `Widget` / `DisplayValue`
- `src/forms/coerce.ts`(114行)— `coerceForm` / `rawValues`
- `src/forms/schema.ts`(56行)— `buildZodSchema` / `parseWithSchema`
- `src/forms/validate.ts`(51行)— `validateSubmission`
- `src/routes/form.ts`(283行)— `addHandler` / `changeHandler` / `save` / `redirectAfterSave`
- `src/views/form.tsx`(103行)— `FormPage`
- `src/routes/index.ts` — `/:model/add/` と `/:model/:pk/change/` を登録
- `test/coerce.test.ts`(25) / `test/form.test.ts`(21)

## パイプライン

```
1 editabilityOf    追加/変更 × 権限 × PK・generated・readonly → omitted / display / editable
2 coerceForm       文字列 → 型。失敗は invalidNumber など
3 buildZodSchema   必須・null 可否・enum・整数 (形の検証)
4 model.validate   業務ルール。フィールドか form に振り分け
5 beforeSave       値を書き換えられる
6 create / update
7 afterSave        失敗しても保存は成功 (warning を付けて 303)
```

2 と 3 の順序が要点。coerce が先なので `validate` に届く値はもう数値や Date になっている。

## 決定

1. **widget は見た目だけで、解釈は列の型だけで決まる。** `coerceForm` も `toFormValue` も
   `meta.kind` で分岐する。だから日付列に `text` を上書きしても、日付文字列が出て日付として
   解釈される。
2. **空文字の意味は4通り。**
   ```
   boolean   未チェック = 送信されない = false
   nullable  null
   notNull   required エラー (ただし追加 + 既定値ありは省略可)
   password  変更時のみ「変更しない」= 値を保持
   ```
3. **password の非対称。** 表示は常に `********`、変更フォームでは空欄を描き戻さない。
   空で送られたら既存値を保つ。`toFormValue` / `DisplayValue` / `coerceForm` の3箇所が
   同じ規則を共有する。
4. **数値の空白は明示的に拒否。** `Number("")` が 0 になるので、空白のみは `invalidNumber`。
   整数列は `parseFieldValue` で範囲と整数性を検査し、失敗は `invalidInteger`。
5. **date-only は UTC 暦日、datetime-local は TZ 変換。** 前者に TZ を適用すると保存日がずれる。
6. **DB エラーの分類は `data/errors.ts` を再利用。** unique / foreignKey / notNull / other を
   文言に写す。SQL と束縛値はログにも画面にも出さない。
7. **FK の選択肢は列ごとに1クエリ。** 200件超は素の input + 参照先一覧へのリンク。参照先の
   view 権限が無ければリンクもしない (`noView`)。
8. **`required` 属性は付けない。** サーバー側のエラーを素のリクエストで観測できるようにするため。

## テストで固定したこと

```
coerce 表         空文字 / boolean / number (空白・abc・小数) / bigint / json / enum / date
再描画            400 + 入力値のエコー (password はエコーしない)
save&continue     303 → /:model/:pk/change/
save&add another  303 → /:model/add/
beforeSave が投げる  400 + hookFailed
afterSave が投げる   303 + warning、行は保存済み
validate の振り分け  編集可能キー → フィールド、それ以外 → form
権限              add:false → 403 / change:false → 読み取り専用 + POST 403
DB                unique → dbUnique、SQL を出さない
FK                select のラベル / noView はリンクなし / 200件超はフォールバック
```

## 実装中に踏んだこと

- **変更ページでは `createdAt` も必須。** `notNull && hasDefault` を省略できるのは追加時だけ。
  テストが `createdAt` を送らず 400 になった。実装は参照実装と同じで、テスト側の前提が誤り。
- **select は `value` 属性を持たない。** 400 のエコーを `inputValue(html, "role")` で見ようとして
  `undefined`。選択肢に無い値はどの option も selected にならないので、エコーは input 側で見る。

## 参照実装との差分

- 参照実装の `test/form.test.ts`(948行) はほぼ全経路を網羅する。こちらは 21 ケースに絞り、
  coerce 表は `test/coerce.test.ts` に分けた。
- `fields.test.ts`(439行) 相当の `allowedWidgets` 網羅テストは Phase 2 のテストに既にある。

## 動作確認 (実サーバー)

```
login: 303
add page has form: true | id input: false
add POST: 303 -> /admin/authors/
list has carol: true
flash: “carol” was added.
change page name value: carol
change page key shown read-only: true
change POST: 303
invalid POST: 400 | errors: This field is required. / Select a valid choice.
```

## 次のフェーズへ進む条件

- 344 テスト / typecheck / lint / build が通る
- 「widget は見た目、解釈は型」の境界と、空文字の4つの意味を説明できる

## 未解決の疑問

- なし
