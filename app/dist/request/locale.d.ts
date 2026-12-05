import type { Context } from "hono";
import { type Locale } from "../messages.js";
export declare const LOCALE_COOKIE = "da_lang";
export declare const LOCALE_MAX_AGE_SEC = 31536000;
/** 言語 cookie は署名しない。UI の言語を選ぶだけなので、偽装されても害がない。 */
export declare function readLocale(c: Context): Locale;
/** 永続化するので、ログアウトやブラウザ再起動をまたいで残る。属性はセッション cookie と揃える。 */
export declare function writeLocale(c: Context, o: {
    prefix: string;
    publicOrigin: string | null;
}, locale: Locale): void;
//# sourceMappingURL=locale.d.ts.map