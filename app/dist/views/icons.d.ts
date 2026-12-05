import type { Messages } from "../messages.js";
import type { FlashLevel } from "../request/flash.js";
export type IconName = "plus" | "pencil" | "trash" | "check" | "x" | "search" | "logout" | "triangle-alert" | "circle-alert";
export declare const ICON_PATHS: Readonly<Record<IconName, string>>;
export declare const FLASH_ICONS: Readonly<Record<FlashLevel, IconName>>;
/** 装飾アイコン。テキストを持たず、支援技術からは隠す。 */
export declare function Icon(props: {
    name: IconName;
}): import("hono/jsx/jsx-dev-runtime").JSX.Element | null;
/** 色付きの check / x と、視覚的に隠した読み上げ用テキスト。 */
export declare function BooleanMark(props: {
    value: boolean;
    t: Messages;
}): import("hono/jsx/jsx-dev-runtime").JSX.Element;
//# sourceMappingURL=icons.d.ts.map