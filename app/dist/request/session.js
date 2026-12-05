import { deleteCookie, getSignedCookie, setSignedCookie } from "hono/cookie";
export const SESSION_COOKIE = "da_session";
const utf8 = (s) => new TextEncoder().encode(s);
/**
 * cookie ごと・インスタンスごとの署名鍵。
 * secret を HMAC の鍵にして、cookie 名と basePath をメッセージとして署名する。
 * 同じ secret でも、別の prefix や別の cookie では検証が通らない。
 */
export async function deriveCookieKey(secret, cookieName, prefix) {
    const key = await crypto.subtle.importKey("raw", utf8(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    return crypto.subtle.sign("HMAC", key, utf8(`${cookieName}\0${prefix}`));
}
// 未来の iat を許す時計ずれの上限。
const FUTURE_SKEW_SEC = 60;
/**
 * Secure 属性の判定。publicOrigin があればそちらを優先する。
 * TLS 終端プロキシの背後では、リクエスト URL は http でもブラウザは https で話している。
 */
export function isSecure(c, publicOrigin) {
    return publicOrigin !== null
        ? publicOrigin.startsWith("https:")
        : new URL(c.req.url).protocol === "https:";
}
/**
 * セッション cookie と flash cookie の set / delete で共有する属性。
 * delete は属性が一致しないと消えないので、4箇所すべてで同じものを使う。
 */
export function cookieAttrs(c, prefix, publicOrigin) {
    return {
        httpOnly: true,
        sameSite: "Lax",
        path: prefix || "/",
        secure: isSecure(c, publicOrigin),
    };
}
export function newCsrfToken() {
    const bytes = crypto.getRandomValues(new Uint8Array(32));
    let bin = "";
    for (const b of bytes)
        bin += String.fromCharCode(b);
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
export function newSession(user, now) {
    return { u: user, csrf: newCsrfToken(), iat: now };
}
function isRecord(v) {
    return typeof v === "object" && v !== null && !Array.isArray(v);
}
/** 署名が正しくても、中身が期待の形でなければ捨てる。 */
function parseSession(raw) {
    let data;
    try {
        data = JSON.parse(raw);
    }
    catch {
        return null;
    }
    if (!isRecord(data))
        return null;
    const { u, csrf, iat } = data;
    if (typeof csrf !== "string" || csrf === "")
        return null;
    if (typeof iat !== "number" || !Number.isFinite(iat))
        return null;
    if (u === null)
        return { u: null, csrf, iat };
    if (!isRecord(u) || typeof u.id !== "string" || typeof u.name !== "string")
        return null;
    return { u: { id: u.id, name: u.name }, csrf, iat };
}
export async function readSession(c, o, now) {
    const raw = await getSignedCookie(c, o.key, SESSION_COOKIE);
    if (typeof raw !== "string")
        return null;
    const session = parseSession(raw);
    if (session === null)
        return null;
    if (now - session.iat > o.maxAgeSec)
        return null;
    if (session.iat > now + FUTURE_SKEW_SEC)
        return null;
    return session;
}
export async function writeSession(c, o, s) {
    // 明示的にキーを並べる。呼び出し側の余計なプロパティを cookie に載せないため。
    const value = JSON.stringify({ u: s.u, csrf: s.csrf, iat: s.iat });
    await setSignedCookie(c, SESSION_COOKIE, value, o.key, {
        ...cookieAttrs(c, o.prefix, o.publicOrigin),
        maxAge: o.maxAgeSec,
    });
}
export function clearSession(c, o) {
    deleteCookie(c, SESSION_COOKIE, cookieAttrs(c, o.prefix, o.publicOrigin));
}
//# sourceMappingURL=session.js.map