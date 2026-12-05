import type { Context } from "hono";
import type { AdminUser } from "../types.js";
export interface Session {
    /** ログイン中の利用者。外部認証モードでは常に null。 */
    u: AdminUser | null;
    csrf: string;
    /** 発行時刻 (unix 秒)。 */
    iat: number;
}
export declare const SESSION_COOKIE = "da_session";
export interface CookieOpts {
    key: ArrayBuffer;
    prefix: string;
    maxAgeSec: number;
    publicOrigin: string | null;
}
/**
 * cookie ごと・インスタンスごとの署名鍵。
 * secret を HMAC の鍵にして、cookie 名と basePath をメッセージとして署名する。
 * 同じ secret でも、別の prefix や別の cookie では検証が通らない。
 */
export declare function deriveCookieKey(secret: string, cookieName: string, prefix: string): Promise<ArrayBuffer>;
/**
 * Secure 属性の判定。publicOrigin があればそちらを優先する。
 * TLS 終端プロキシの背後では、リクエスト URL は http でもブラウザは https で話している。
 */
export declare function isSecure(c: Context, publicOrigin: string | null): boolean;
/**
 * セッション cookie と flash cookie の set / delete で共有する属性。
 * delete は属性が一致しないと消えないので、4箇所すべてで同じものを使う。
 */
export declare function cookieAttrs(c: Context, prefix: string, publicOrigin: string | null): {
    readonly httpOnly: true;
    readonly sameSite: "Lax";
    readonly path: string;
    readonly secure: boolean;
};
export declare function newCsrfToken(): string;
export declare function newSession(user: AdminUser | null, now: number): Session;
export declare function readSession(c: Context, o: CookieOpts, now: number): Promise<Session | null>;
export declare function writeSession(c: Context, o: CookieOpts, s: Session): Promise<void>;
export declare function clearSession(c: Context, o: CookieOpts): void;
//# sourceMappingURL=session.d.ts.map