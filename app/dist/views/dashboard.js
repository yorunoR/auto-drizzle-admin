import { jsx as _jsx, jsxs as _jsxs } from "hono/jsx/jsx-runtime";
import { Icon } from "./icons.js";
import { Layout } from "./layout.js";
export function DashboardPage(props) {
    const { prefix, models, t } = props;
    return (_jsxs(Layout, { ...props, children: [_jsx("h1", { children: props.title }), _jsx("div", { class: "module", children: _jsx("table", { id: "dashboard", children: _jsx("tbody", { children: models.map((m) => (_jsxs("tr", { "data-model": m.slug, children: [_jsx("th", { scope: "row", children: m.label }), _jsx("td", { children: m.canAdd ? (_jsxs("a", { class: "addlink", href: `${prefix}/${m.slug}/add/`, children: [_jsx(Icon, { name: "plus" }), t.add] })) : null }), _jsx("td", { children: _jsxs("a", { class: "changelink", href: `${prefix}/${m.slug}/`, children: [_jsx(Icon, { name: "pencil" }), t.change] }) })] }))) }) }) })] }));
}
//# sourceMappingURL=dashboard.js.map