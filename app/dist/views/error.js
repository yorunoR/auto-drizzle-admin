import { jsx as _jsx, jsxs as _jsxs } from "hono/jsx/jsx-runtime";
import { Layout } from "./layout.js";
export function ErrorPage(props) {
    return (_jsxs(Layout, { ...props, children: [_jsx("h1", { children: String(props.status) }), _jsx("p", { class: "error-message", children: props.message })] }));
}
//# sourceMappingURL=error.js.map