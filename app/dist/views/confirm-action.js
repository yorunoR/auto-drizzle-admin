import { jsx as _jsx, jsxs as _jsxs } from "hono/jsx/jsx-runtime";
import { Icon } from "./icons.js";
import { Layout } from "./layout.js";
export function ConfirmActionPage(props) {
    const { t, action, actionLabel, isDelete, items, listHref, backQuery, csrfToken } = props;
    return (_jsxs(Layout, { ...props, children: [_jsx("h1", { children: props.title }), _jsxs("form", { id: "action-confirm", method: "post", class: isDelete ? "delete-action" : undefined, action: `${listHref}${backQuery}`, children: [_jsx("input", { type: "hidden", name: "_csrf", value: csrfToken }), _jsx("input", { type: "hidden", name: "action", value: action }), _jsx("input", { type: "hidden", name: "_confirm", value: "1" }), items.map((item) => (_jsx("input", { type: "hidden", name: "_selected", value: item.pk }))), _jsx("p", { class: "confirm-text", children: t.confirmAction(actionLabel) }), _jsx("ul", { class: "objects", children: items.map((item) => (_jsx("li", { children: item.label }))) }), _jsxs("div", { class: "submit-row", children: [_jsxs("button", { type: "submit", children: [_jsx(Icon, { name: isDelete ? "trash" : "check" }), t.confirmYes] }), _jsxs("a", { href: `${listHref}${backQuery}`, children: [_jsx(Icon, { name: "x" }), t.cancel] })] })] })] }));
}
//# sourceMappingURL=confirm-action.js.map