# Phase 11 — サンプルアプリ + 総合検証

日付: 2026-12-05 / 状態: 完了

## 目的

`src/` だけでは「使えるか」が分からない。users / posts / tags の3モデルを実際に登録し、
サインインから一覧・追加・変更・削除・一括操作までをブラウザで通す。そのうえで参照実装を
別ポートで起動し、同じ URL を叩いて HTML を突き合わせる。

## 成果物

- `example/schema.ts`(33行)— users / posts / tags (enum, boolean, timestamp, json, FK)
- `example/seed.ts`(80行)— DDL と決定的な seed (5 users / 8 tags / 60 posts)
- `example/app.ts`(86行)— `createExampleAdmin` / `createExampleApp`、actions 2つ
- `example/host-guard.ts`(31行)— DNS リバインディング対策 (既定パスワードを守る)
- `example/server.ts`(32行)— ループバック既定の listen、`pnpm example`
- `package.json` — `"example": "tsx example/server.ts"`

## 動かす

```
pnpm example                 # http://127.0.0.1:3000/admin/  admin / admin
PORT=3010 pnpm example        # ポートだけ変える
HOST=0.0.0.0 ADMIN_PASSWORD=... pnpm example
```

seed は乱数を使わない。`publishAgesDays = [0, 2, 5, min(12, 今日-1), 40, 75]` で
「今日 / 7日以内 / 今月 / それ以前」の全プリセットに当たる行を作る。月初でも今月分が
先月に落ちないよう `min(12, 今日-1)` で丸めている。

## 総合検証 (実 HTTP)

```
GET /                       → 302 /admin/
login (admin/admin)         → 303 /admin/
dashboard models            → users, posts, tags
users ?q=a&o=email&f_role=editor → 2 results / 先頭 bob@example.com
add tag                     → 303 /admin/tags/ + "“tags #9” was added."
change tag                  → 303 + 一覧に反映
delete tag                  → 303 + 行が消える
bulk delete (posts)         → 確認 200 → 303 + "Deleted 1 item."
custom action activate      → 303 + "1 user(s) activated"
static CSS                  → 200, public/max-age=31536000/immutable
logout                      → 303 /admin/login/
```

一括削除の確認ページは `_confirm` を hidden で持ち、`?q=&o=` を保ったまま同じ URL に
POST し直す。PRG で一覧に戻ると flash が1回だけ出る。

## 参照実装との突き合わせ

参照実装を scratch にコピーして別ポート (3011) で起動し、同じ操作で HTML を取得して比較した。
`_csrf`、cookie、日付、CSS の `?v=` ハッシュを正規化したうえでの結果:

```
SAME   /admin/                                  3307b
SAME   /admin/users/                            6702b
SAME   /admin/users/?q=a&o=email&f_role=editor  5510b
SAME   /admin/users/?f_active=0                 6881b
SAME   /admin/users/add/                        3125b
SAME   /admin/users/1/change/                   3854b
SAME   /admin/users/1/delete/                   2215b
SAME   /admin/posts/?p=2                       10113b
SAME   /admin/posts/?o=-title&q=Post           10516b
SAME   /admin/tags/add/                         2583b
SAME   /admin/nope/                             1334b
DIFF   /admin/static/admin.css
```

**11ページがバイト一致。** 差分は `admin.css` だけで、これは意図した差 (下記)。

## 決定 / 参照実装との違い

1. **CSS は簡易版。** 参照実装の 348行 (Django の管理画面 CSS 由来) は移植せず、同じクラス名を
   対象にした約200行を自作した。HTML が一致するので、クラス名の契約は満たしている。
2. **`example/app.ts` の未使用 import を落とした。** 参照実装は `jsx` を import しているが
   使っていない。biome が落とすので外した。
3. **`MAX_SELECTED` の置き場所。** 参照実装は `routes/actions.ts`、こちらは Phase 2 の都合で
   `src/limits.ts`。値は同じ 500。
4. **OIDC サンプルは未移植。** 計画どおり「以後 (希望があれば)」。`example/oidc/` は 595行あり、
   `@hono/oidc-auth` / `oidc-provider` と証明書生成が要る。Phase 11 の完了条件には含めていない。

## 実装中に踏んだこと

1. **比較の初回で2ページが差分になった。** 原因は参照ではなく、こちらの検証スクリプトが
   先に CRUD (activate / 一括削除) を流して DB を書き換えていたこと。`:memory:` でも
   同じプロセスが生きていれば状態は残る。サーバーを再起動して seed からやり直したら一致した。
2. **`kill` しても tsx の子プロセスがポートを掴んだままだった。** `ps` で親子を確認して
   両方落とす必要がある。ポートが空いたことを `ss` で確認してから再起動した。
3. **HTML の比較は文字単位でないと読めない。** 改行がほぼ無いので行 diff では1行目から
   全部差分になる。最初に異なる文字位置を出し、前後120文字を並べる形にした。

## 次のフェーズへ進む条件

- `pnpm test` / `typecheck` / `lint` / `build` が通る
- `pnpm example` で一連の CRUD ができる
- 参照実装との差分が「CSS のみ」であることを、自分の言葉で説明できる

## 未解決の疑問

- OIDC サンプル (`example/oidc/`) を移植するか。移植するなら Phase 12 として、
  `@hono/oidc-auth` + ローカル mock IdP + 証明書生成までを1フェーズで扱う。
