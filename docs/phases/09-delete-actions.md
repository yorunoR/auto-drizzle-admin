# Phase 9 — 削除 + カスタムアクション

日付: 2026-12-05 / 状態: 完了

## 目的

行を消す経路と、選択した複数行に対して利用者の関数を走らせる経路を、同じ確認ページの形に揃える。
クライアントから来る `_selected` を信頼しない、という一点がこのフェーズの主題。

## 成果物

- `src/routes/delete.ts`(72行)— `deleteHandler`
- `src/routes/actions.ts`(113行)— `actionsHandler` / `selectedIds`
- `src/views/delete.tsx`(31行)— `DeletePage`
- `src/views/confirm-action.tsx`(54行)— `ConfirmActionPage`
- `src/routes/index.ts` — `POST /:model/` と `GET|POST /:model/:pk/delete/` を登録
- `test/delete.test.ts`(6) / `test/actions.test.ts`(11)

## 2つの経路

```
POST /:model/:pk/delete/   単体。行を引き、確認 → beforeDelete → delete → flash
POST /:model/              一括。_selected を読み、action で分岐
  delete_selected          確認 → 各行の beforeDelete → delete → deletedMany(n)
  カスタム action           confirm なら確認 → run({ ids, db, user }) → メッセージ
```

一括削除も「1行ずつ消す」のではなく `delete(ids)` を1回呼びます。ただし `beforeDelete` は
行ごとに呼ぶので、フックが行の内容を見て拒否できます。1行でも投げたら全体を中止し、まだ
何も消していません。

## 決定

1. **`_selected` は文字列の配列として読み、`Set` で重複を落とす。** 同じ id を2回送っても
   削除件数は1。`File` や数値は無視する。
2. **上限は `MAX_SELECTED = 500`(`src/limits.ts`)。** 束縛パラメータの数を抑えるため。
   超過は 400 ではなく、warning の flash を付けて一覧へ 303。
3. **0件選択は warning。** 「何も選ばずに実行」は利用者の操作ミスなので、エラー画面は出さない。
4. **全部消えていた場合も warning。** 確認ページを出す前に `getMany` が空を返したら、
   確認する対象が無い。単体削除の「0行削除」だけは `alreadyDeleted` で区別する
   (確認後に消えたのか、最初から無かったのかは、単体なら区別できる)。
5. **確認ページは削除とカスタムで同じ部品。** `isDelete` がボタンのアイコンと class を変えるだけ。
   だから「confirm: true のアクション」と「削除」で見た目と PRG の挙動が揃う。
6. **カスタムアクションの権限は `change`。** 独自の権限名を増やさない
   (`ACTION_PERMISSION = "change"`)。削除は `delete`。
7. **`run` が投げたら `actionFailed`。SQL もメッセージも出さない。** フックと同じ扱い。
8. **一覧の状態を保つ。** 一括操作の送信先は `/:model/` + 現在のクエリ。確認ページの
   `<form action>` も同じクエリなので、確認 → 実行 → 一覧復帰で `q`/`o`/`f_*` が残る。

## テストで固定したこと

```
単体削除      確認ページのラベルとキャンセル先 / 303 + deleted(label) / 404 / delete 権限なし 403
FK 違反       dbForeignKey を flash、行は残る、SQL を出さない
beforeDelete  投げる → hookFailed、行は残る
一括          0件 → noSelection / 501件 → tooManySelected(500) / 重複 id は1回だけ数える
確認          labels を列挙、action 属性に現在のクエリ (& は &amp;)
カスタム      confirm あり → 確認 → run(ids) → result.message / confirm なし → 即実行
              投げる → actionFailed / change 権限なし → 403 / 未知の action → unknownAction
```

## 実装中に踏んだこと

1. **テストの削除対象が全部 FK で参照されていた。** authors の4行はすべて articles から
   参照されているので、単体削除も一括削除も必ず `dbForeignKey` になった。削除の成功経路は
   参照されない `kv` と `articles` で試すように直した。
2. **flash の文言がセル文字列を含む。** 削除後に `expect(list).not.toContain("one")` が落ちた。
   `t.deleted("one")` 自体が "one" を含むため。セルで見るべきなので `<td>one</td>` に変えた。
3. **HTML 属性の `&` は `&amp;`。** 確認フォームの action を素の `?q=a&o=title` で比較して
   落ちた。テスト側で実体参照に合わせた。

## 参照実装との差分

- `MAX_SELECTED` は参照実装では `routes/actions.ts` 内。こちらは Phase 2 でルート層が無かった
  ため `src/limits.ts` に独立させ、`admin.ts` の `listPerPage` 上限と共有している。
- 参照実装の `test/actions.test.ts` は 500件境界や `_selected` の型混在まで網羅する。
  こちらは主要経路 11 ケースに絞った。

## 次のフェーズへ進む条件

- 361 テスト / typecheck / lint / build が通る
- 「クライアントから来る id を信頼しない」が、どの層で何を守っているか説明できる

## 未解決の疑問

- なし
