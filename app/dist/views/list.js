import { jsx as _jsx, jsxs as _jsxs } from "hono/jsx/jsx-runtime";
import { SELECT_ALL_SCRIPT } from "../static/select-all.js";
import { BooleanMark, Icon } from "./icons.js";
import { Layout } from "./layout.js";
const WINDOW = 5;
// 現在ページの前後、最大 WINDOW 個のページ番号。1..pages の内側に保つ。
function pageWindow(page, pages) {
    const start = Math.max(1, Math.min(page - Math.floor(WINDOW / 2), pages - WINDOW + 1));
    const end = Math.min(pages, start + WINDOW - 1);
    const numbers = [];
    for (let n = start; n <= end; n++)
        numbers.push(n);
    return numbers;
}
function Paginator(props) {
    const { page, pages, total, pageHref, t } = props;
    return (_jsxs("p", { class: "paginator", children: [page > 1 && pages >= 1 ? (_jsx("a", { class: "prev", rel: "prev", href: pageHref(Math.min(page - 1, pages)), children: "\u2039" })) : null, pageWindow(page, pages).map((n) => n === page ? (_jsx("span", { class: "this-page", children: String(n) })) : (_jsx("a", { href: pageHref(n), children: String(n) }))), page < pages ? (_jsx("a", { class: "next", rel: "next", href: pageHref(page + 1), children: "\u203A" })) : null, _jsx("span", { class: "result-count", children: t.resultCount(total) })] }));
}
export function ListPage(props) {
    const { t, prefix, csrfToken, model, columns, rows, q, filters, actions, canAdd, backQuery } = props;
    const listUrl = `${prefix}/${model.slug}/`;
    return (_jsxs(Layout, { ...props, children: [_jsx("h1", { children: props.title }), canAdd ? (_jsx("ul", { class: "object-tools", children: _jsx("li", { children: _jsxs("a", { class: "addlink", href: `${listUrl}add/`, children: [_jsx(Icon, { name: "plus" }), t.add] }) }) })) : null, _jsxs("div", { id: "changelist", children: [_jsxs("div", { class: "changelist-form-container", children: [q === null ? null : (_jsxs("form", { id: "changelist-search", method: "get", action: listUrl, children: [_jsx("input", { type: "text", name: "q", value: q ?? "", placeholder: t.searchPlaceholder }), _jsxs("button", { type: "submit", children: [_jsx(Icon, { name: "search" }), t.search] })] })), _jsxs("form", { id: "changelist-form", method: "post", action: `${listUrl}${backQuery}`, children: [_jsx("input", { type: "hidden", name: "_csrf", value: csrfToken }), actions.length > 0 ? (_jsxs("div", { class: "actions", children: [_jsxs("select", { name: "action", children: [_jsx("option", { value: "", children: t.action }), actions.map((a) => (_jsx("option", { value: a.name, children: a.label })))] }), _jsx("button", { type: "submit", name: "index", value: "0", children: t.run })] })) : null, _jsx("div", { class: "results", children: _jsxs("table", { id: "result_list", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { class: "action-checkbox-column", children: _jsx("input", { type: "checkbox", id: "action-toggle", "aria-label": t.selectAll, hidden: true }) }), columns.map((c) => (_jsx("th", { "data-key": c.key, "data-sort": c.sort, children: c.sortHref === null ? (c.key) : (_jsx("a", { class: "sort", href: c.sortHref, children: c.key })) })))] }) }), _jsx("tbody", { children: rows.map((row) => (_jsxs("tr", { children: [_jsx("td", { class: "action-checkbox", children: _jsx("input", { type: "checkbox", name: "_selected", value: row.pk }) }), row.cells.map((cell) => {
                                                                const content = cell.bool === undefined ? (cell.text) : (_jsx(BooleanMark, { value: cell.bool, t: t }));
                                                                return (_jsx("td", { children: cell.href === undefined ? content : _jsx("a", { href: cell.href, children: content }) }));
                                                            })] }))) })] }) })] }), _jsx(Paginator, { page: props.page, pages: props.pages, total: props.total, pageHref: props.pageHref, t: t })] }), filters.length > 0 ? (_jsxs("aside", { id: "changelist-filter", children: [_jsx("h2", { children: t.filter }), filters.map((f) => (_jsxs("div", { "data-filter": f.key, children: [_jsx("h3", { children: f.key }), _jsx("ul", { children: f.choices.map((choice) => (_jsx("li", { class: choice.selected ? "selected" : undefined, children: _jsx("a", { href: choice.href, children: choice.label }) }))) })] })))] })) : null] }), _jsx("script", { children: SELECT_ALL_SCRIPT })] }));
}
//# sourceMappingURL=list.js.map