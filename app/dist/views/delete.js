import { jsx as _jsx, jsxs as _jsxs } from "hono/jsx/jsx-runtime";
import { Icon } from "./icons.js";
import { Layout } from "./layout.js";
export function DeletePage(props) {
    const { t } = props;
    return (_jsxs(Layout, { ...props, children: [_jsx("h1", { children: props.title }), _jsxs("form", { id: "delete-form", method: "post", children: [_jsx("input", { type: "hidden", name: "_csrf", value: props.csrfToken }), _jsx("p", { class: "confirm-text", children: t.confirmDelete(props.objectLabel) }), _jsxs("div", { class: "submit-row", children: [_jsxs("button", { type: "submit", children: [_jsx(Icon, { name: "trash" }), t.confirmYes] }), _jsxs("a", { href: props.cancelHref, children: [_jsx(Icon, { name: "x" }), t.cancel] })] })] })] }));
}
//# sourceMappingURL=delete.js.map