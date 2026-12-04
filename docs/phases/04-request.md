# Phase 4 — リクエスト文脈とセキュリティ

日付: 2026-12-04 / 状態: 完了

## 目的

「誰がログインしているか」と「その人がこの操作をしてよいか」を、cookie とヘッダだけで
安全に判定する。ルート層 (Phase 5) はここで作った道具を並べるだけになる。

## 成果物

- `src/request/session.ts` — 署名付きセッション cookie、CSRF トークン、cookie 属性
- `src/request/csrf.ts` — 定数時間比較 (`tokensEqual`) と `CSRF_FIELD` だけ
- `src/request/flash.ts` — 1回だけ表示するメッセージ
- `src/request/redirect.ts` — `safeNext`(戻り先の許可リスト)とログイン URL
- `src/request/permissions.ts` — `can` / `canAny`
- `src/request/locale.ts` — 言語 cookie
- `src/messages.ts` — `Locale` 型と検証のみ (辞書は Phase 10)
- `test/session|crsf|flash|redirect|permissions|locale.test.ts`

## 中核: なぜ cookie ごとに鍵を導出するのか

```
key = HMAC-SHA256(key = secret, message = "<cookie名>\0<basePath>")
```

同じ `secret` を複数の管理画面で使い回しても、`basePath` が違えば鍵が違うので、
片方の cookie がもう片方で通ることはない。セッション cookie と flash cookie も鍵が違う。
テストで「別 prefix で署名した cookie は検証に落ちる」ことを固定している。

## その他の決定

1. **`Secure` は `publicOrigin` を優先する。** TLS 終端プロキシの背後では、リクエスト URL は
   http でもブラウザは https で話している。`publicOrigin` が `http:` なら、リクエストが
   https でも `Secure` を付けない(そうしないと cookie が送られない)。
2. **署名が正しくても中身を検証する。** `csrf` が空文字、`iat` が非数値、`u` の形が違う、
   などは捨てる。署名は「改ざんされていない」ことしか保証しない。
3. **`iat` は2方向に検査する。** 期限切れ(`now - iat > maxAge`)と、未来すぎる値
   (`iat > now + 60`)の両方。時計ずれの許容は60秒。
4. **cookie 属性は4箇所で共有する。** set と delete で属性が違うと削除が効かないので、
   `cookieAttrs()` を1つだけ用意して全部がそれを使う。
5. **CSRF は二層。** Origin / Sec-Fetch-Site の検査(ミドルウェア)と、per-session トークンの
   比較(ルート層)。hono の `csrf()` は form 系の content-type のときだけ Origin を見るので、
   JSON の POST はすり抜ける。だから全 POST で `_csrf` を検証する層が別に要る。
6. **flash は読んだら必ず消す。** 署名が不正でも、cookie が存在したら削除する。
   壊れた cookie が残り続けないようにするため。
7. **`safeNext` は正規化せず拒否する。** ブラウザはタブ・LF・CR を落とし、`\` を `/` として
   扱う。正規化して受け入れると、検証時と実際の遷移先がずれる。

## 実測で分かったこと

1. **`setCookie` は `Set-Cookie` を追記する。** 1リクエストで2回 `addFlash` すると
   `Set-Cookie` が2本になり、ブラウザは最後を採用する。テストで `headers.get("set-cookie")`
   を使うと1本目しか取れないので、`headers.getSetCookie()` の最後を見る必要がある。
   (実装側は `pending` WeakMap で2回目に全件を書き直している)
2. **`new URL()` は `%2e%2e` も解決する。** `/admin/%2e%2e/secret` は `/secret` に正規化され、
   「prefix の外」として拒否される。デコード後の `..` 検査は二重防御として残しているが、
   実際に効いているのは URL 正規化と prefix 判定のほう。
3. **`.` 単体は畳まれる。** `/admin/./x` は `/admin/x` になり、prefix 内なので許可される。
   これは traversal ではないので拒否する理由がない。
4. **hono の `csrf()` は content-type が form 系でなければ何もしない。** テストで
   JSON の POST が Origin 不一致でも通ることを確認した(だから token 検査が必須)。

## 参照実装との差分

- `src/messages.ts` は `Locale` 型と `isLocale` / `DEFAULT_LOCALE` だけ。辞書と `t` は Phase 10。
- それ以外は同等。

## 次のフェーズへ進む条件

- 207 テスト / typecheck / lint / build が通る
- 「なぜ cookie ごとに鍵を導出するのか」「なぜ Origin 検査だけでは足りないのか」を説明できる

## 未解決の疑問

- なし
