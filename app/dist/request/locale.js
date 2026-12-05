import { getCookie, setCookie } from "hono/cookie";
import { DEFAULT_LOCALE, isLocale } from "../messages.js";
import { cookieAttrs } from "./session.js";
export const LOCALE_COOKIE = "da_lang";
export const LOCALE_MAX_AGE_SEC = 31536000;
/** 言語 cookie は署名しない。UI の言語を選ぶだけなので、偽装されても害がない。 */
export function readLocale(c) {
    const v = getCookie(c, LOCALE_COOKIE);
    return isLocale(v) ? v : DEFAULT_LOCALE;
}
/** 永続化するので、ログアウトやブラウザ再起動をまたいで残る。属性はセッション cookie と揃える。 */
export function writeLocale(c, o, locale) {
    setCookie(c, LOCALE_COOKIE, locale, {
        ...cookieAttrs(c, o.prefix, o.publicOrigin),
        maxAge: LOCALE_MAX_AGE_SEC,
    });
}
//# sourceMappingURL=locale.js.map