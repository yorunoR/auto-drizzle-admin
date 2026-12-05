import type { Context } from "hono";
export type FlashLevel = "success" | "warning" | "error";
export interface FlashMessage {
    level: FlashLevel;
    text: string;
}
export declare const FLASH_COOKIE = "da_flash";
export interface FlashOpts {
    key: ArrayBuffer;
    prefix: string;
    publicOrigin: string | null;
}
export declare function addFlash(c: Context, o: FlashOpts, msgs: FlashMessage[]): Promise<void>;
export declare function consumeFlash(c: Context, o: FlashOpts): Promise<FlashMessage[]>;
//# sourceMappingURL=flash.d.ts.map