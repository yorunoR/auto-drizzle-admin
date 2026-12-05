import { deleteCookie, getSignedCookie, setSignedCookie } from "hono/cookie";
import { cookieAttrs } from "./session.js";
export const FLASH_COOKIE = "da_flash";
const FLASH_MAX_AGE_SEC = 60;
const LEVELS = ["success", "warning", "error"];
// このレスポンスで既に積んだメッセージ。2回目の Set-Cookie が1回目を上書きしてしまうため。
const pending = new WeakMap();
function isFlashMessage(v) {
    if (typeof v !== "object" || v === null)
        return false;
    const m = v;
    return typeof m.level === "string" && LEVELS.includes(m.level) && typeof m.text === "string";
}
export async function addFlash(c, o, msgs) {
    const all = [...(pending.get(c) ?? []), ...msgs.map(({ level, text }) => ({ level, text }))];
    pending.set(c, all);
    await setSignedCookie(c, FLASH_COOKIE, JSON.stringify(all), o.key, {
        ...cookieAttrs(c, o.prefix, o.publicOrigin),
        maxAge: FLASH_MAX_AGE_SEC,
    });
}
export async function consumeFlash(c, o) {
    const raw = await getSignedCookie(c, o.key, FLASH_COOKIE);
    if (raw === undefined)
        return [];
    // cookie があったら必ず消す。壊れたものが残り続けないように。
    deleteCookie(c, FLASH_COOKIE, cookieAttrs(c, o.prefix, o.publicOrigin));
    if (raw === false)
        return [];
    let data;
    try {
        data = JSON.parse(raw);
    }
    catch {
        return [];
    }
    if (!Array.isArray(data) || !data.every(isFlashMessage))
        return [];
    return data.map(({ level, text }) => ({ level, text }));
}
//# sourceMappingURL=flash.js.map