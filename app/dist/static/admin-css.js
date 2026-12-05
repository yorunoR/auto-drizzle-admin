// 管理画面のスタイルシート。ビルド無しで配信するので、ここが唯一の CSS。
// クラス名は views/ の JSX と対応している。
export const ADMIN_CSS = `:root {
  --fg: #1c1c1c;
  --muted: #666;
  --line: #dcdcdc;
  --bg: #fff;
  --bg-soft: #f6f6f6;
  --accent: #2b5f9e;
  --ok: #1d6b32;
  --warn: #8a5a00;
  --err: #a1201c;
}

* { box-sizing: border-box; }

body {
  margin: 0;
  color: var(--fg);
  background: var(--bg);
  font: 14px/1.5 system-ui, -apple-system, "Segoe UI", "Noto Sans JP", sans-serif;
}

a { color: var(--accent); }
a:hover { text-decoration: none; }

#header {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 10px 24px;
  background: #26374a;
  color: #fff;
}
#header a { color: #fff; text-decoration: none; }
.site-title { font-size: 18px; font-weight: 600; }
.header-tools { display: flex; align-items: center; gap: 16px; margin-left: auto; }

.lang-switch { display: flex; align-items: center; gap: 2px; margin: 0; }
.lang-switch button {
  background: none;
  border: 0;
  color: #cdd7e3;
  font: inherit;
  padding: 2px 4px;
  cursor: pointer;
}
.lang-switch button[aria-current="true"] { color: #fff; font-weight: 600; }

.user-tools { display: flex; align-items: center; gap: 8px; }
.user-tools form { margin: 0; }
.user-tools button {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  background: none;
  border: 0;
  color: #cdd7e3;
  font: inherit;
  cursor: pointer;
}

.breadcrumbs { padding: 10px 24px; color: var(--muted); font-size: 13px; }
.breadcrumbs a { color: var(--muted); }

.messagelist {
  list-style: none;
  margin: 0 24px 16px;
  padding: 0;
  display: grid;
  gap: 6px;
}
.messagelist li {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border-radius: 4px;
  border: 1px solid;
}
.messagelist li.success { color: var(--ok); border-color: #b6d9c1; background: #f1f9f3; }
.messagelist li.warning { color: var(--warn); border-color: #e8d5a8; background: #fdf8ea; }
.messagelist li.error { color: var(--err); border-color: #e6c0be; background: #fdf1f0; }

#content { padding: 8px 24px 48px; max-width: 1100px; }
#content h1 { font-size: 26px; font-weight: 400; margin: 16px 0; }

.error-message { font-size: 15px; }
.errornote {
  margin: 0 0 16px;
  padding: 8px 12px;
  border: 1px solid #e6c0be;
  background: #fdf1f0;
  color: var(--err);
}

.icon { flex: none; vertical-align: -3px; }
.boolean-mark[data-bool="true"] .icon { color: var(--ok); }
.boolean-mark[data-bool="false"] .icon { color: var(--err); }
.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

form { margin: 0; }
.form-row { display: flex; align-items: flex-start; gap: 12px; margin-bottom: 12px; }
.form-row label { flex: 0 0 170px; padding-top: 6px; font-weight: 600; }
.form-row input[type="text"],
.form-row input[type="number"],
.form-row input[type="password"],
.form-row input[type="date"],
.form-row input[type="datetime-local"],
.form-row select,
.form-row textarea {
  flex: 1 1 auto;
  max-width: 520px;
  padding: 6px 8px;
  border: 1px solid var(--line);
  border-radius: 3px;
  font: inherit;
  background: #fff;
}
.form-row textarea { min-height: 120px; font-family: ui-monospace, monospace; }
.form-row.errors label { color: var(--err); }
.errorlist { margin: 0 0 8px; padding: 0; list-style: none; color: var(--err); font-size: 13px; }
.readonly { flex: 1 1 auto; padding-top: 6px; }
.help { color: var(--muted); font-size: 13px; }

.submit-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  margin: 24px 0 0;
  padding: 12px 0 0;
  border-top: 1px solid var(--line);
}
.submit-row button,
.submit-row .button,
.actions button {
  padding: 7px 14px;
  border: 1px solid var(--line);
  border-radius: 3px;
  background: var(--bg-soft);
  color: var(--fg);
  font: inherit;
  cursor: pointer;
}
.submit-row button[type="submit"] { background: var(--accent); border-color: var(--accent); color: #fff; }
.submit-row a.deletelink { margin-inline-start: auto; color: var(--err); }

table.results { width: 100%; border-collapse: collapse; }
table.results th,
table.results td { padding: 8px 10px; border-bottom: 1px solid var(--line); text-align: left; }
table.results thead th { background: var(--bg-soft); font-weight: 600; white-space: nowrap; }
table.results tbody tr:hover { background: #fafbfc; }
table.results th a { color: inherit; text-decoration: none; }
table.results td.null { color: var(--muted); }

.paginator {
  display: flex;
  gap: 4px;
  align-items: center;
  margin: 16px 0;
  padding: 0;
  list-style: none;
}
.paginator a,
.paginator .this-page {
  padding: 4px 9px;
  border: 1px solid var(--line);
  border-radius: 3px;
  text-decoration: none;
}
.paginator .this-page { background: var(--accent); border-color: var(--accent); color: #fff; }

#changelist { display: flex; gap: 24px; align-items: flex-start; }
#changelist .main { flex: 1 1 auto; min-width: 0; }
#changelist-filter { flex: 0 0 210px; }
#changelist-filter h2 { font-size: 13px; text-transform: uppercase; color: var(--muted); }
#changelist-filter ul { margin: 0 0 16px; padding: 0; list-style: none; }
#changelist-filter li { padding: 3px 0; }
#changelist-filter .selected { font-weight: 600; }

.actions { display: flex; align-items: center; gap: 8px; margin: 0 0 12px; }
.actions select { padding: 6px 8px; border: 1px solid var(--line); border-radius: 3px; font: inherit; }
#searchbar { display: flex; gap: 6px; margin: 0 0 12px; }
#searchbar input[type="search"] { flex: 1 1 auto; max-width: 340px; padding: 6px 8px; border: 1px solid var(--line); border-radius: 3px; font: inherit; }
#searchbar button { padding: 6px 12px; }

fieldset { margin: 0 0 24px; padding: 16px; border: 1px solid var(--line); border-radius: 4px; }
fieldset legend { padding: 0 6px; font-weight: 600; }
fieldset h2 { margin: 0 0 12px; font-size: 15px; }

@media (max-width: 767px) {
  #header { padding: 10px 16px; }
  .breadcrumbs { padding: 8px 16px; }
  .messagelist { margin-left: 16px; margin-right: 16px; }
  #content { padding: 8px 16px 32px; }
  #content h1 { font-size: 22px; }
  #changelist { flex-direction: column; align-items: stretch; }
  #changelist-filter { order: -1; flex: 0 0 auto; }
  .form-row label { flex-basis: 100%; padding-top: 0; }
  .results { display: block; overflow-x: auto; }
}
`;
// FNV-1a 32bit。キャッシュ破棄のためだけの値なので、暗号学的強度は要らない。
function fnv1a(text) {
    let hash = 0x811c9dc5;
    for (let i = 0; i < text.length; i++) {
        hash ^= text.charCodeAt(i);
        hash = Math.imul(hash, 0x01000193);
    }
    return (hash >>> 0).toString(16).padStart(8, "0");
}
export const ADMIN_CSS_VERSION = fnv1a(ADMIN_CSS);
//# sourceMappingURL=admin-css.js.map