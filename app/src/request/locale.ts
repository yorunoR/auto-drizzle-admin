import type { Context } from "hono";
import { getCookie, setCookie } from "hono/cookie";
import { DEFAULT_LOCALE, isLocale, type Locale } from "../messages.js";
import { cookieAttrs } from "./session.js";

export const LOCALE_COOKIE = "da_lang";
export const LOCALE_MAX_AGE_SEC = 31536000;

/** 言語 cookie は署名しない。UI の言語を選ぶだけなので、偽装されても害がない。 */
export function readLocale(c: Context): Locale {
  const v = getCookie(c, LOCALE_COOKIE);
  return isLocale(v) ? v : DEFAULT_LOCALE;
}

/** 永続化するので、ログアウトやブラウザ再起動をまたいで残る。属性はセッション cookie と揃える。 */
export function writeLocale(
  c: Context,
  o: { prefix: string; publicOrigin: string | null },
  locale: Locale,
): void {
  setCookie(c, LOCALE_COOKIE, locale, {
    ...cookieAttrs(c, o.prefix, o.publicOrigin),
    maxAge: LOCALE_MAX_AGE_SEC,
  });
}
