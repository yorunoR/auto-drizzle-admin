import { jsx } from "hono/jsx";
import type { DbRow } from "../data/repository.js";
import type { FieldMeta } from "../introspect/index.js";
import { ACTION_PERMISSION, can } from "../request/permissions.js";
import type { AdminUser, ResolvedModel } from "../types.js";
import { cellBoolean, formatCell } from "../views/format.js";
import { type Cell, ListPage, type ListPageProps } from "../views/list.js";
import { type SortState, sortHref, withQuery } from "../views/url.js";
import {
  type AdminContext,
  defaultOrdering,
  errorPage,
  modelOr404,
  pageChrome,
  renderPage,
  requireUser,
} from "./context.js";

const FK_FILTER_LIMIT = 200;
const SEARCH_MAX_LENGTH = 200;
// ラベルはメッセージのキーで、リクエストの辞書から引く。
const DATE_PRESETS = [
  { value: "today", label: "today" },
  { value: "past7", label: "past7" },
  { value: "month", label: "thisMonth" },
  { value: "year", label: "thisYear" },
] as const;

const enc = (pk: unknown): string => encodeURIComponent(String(pk));

type OrderItem = { key: string; desc: boolean };

/** ユーザーが書いた `o`: `listDisplay` のキーだけ、それぞれ1回 (decision 013 item 6)。 */
function parseOrdering(raw: string | null, allowed: readonly string[]): OrderItem[] {
  const items: OrderItem[] = [];
  for (const part of (raw ?? "").split(",")) {
    const desc = part.startsWith("-");
    const key = desc ? part.slice(1) : part;
    if (allowed.includes(key) && !items.some((i) => i.key === key)) items.push({ key, desc });
  }
  return items;
}

function parsePage(raw: string | null): number {
  if (raw === null || !/^\d+$/.test(raw)) return 1;
  const n = Number(raw);
  return Number.isSafeInteger(n) && n >= 1 ? n : 1;
}

const isDateFilter = (f: FieldMeta): boolean => f.kind === "date" || f.isDateOnly;

/**
 * 参照先モデルが登録済みで、かつ利用者が見られない FK 列のキー。
 * その列は生値だけを出し、ラベルもリンクもフィルタも付けない (decision 034)。
 */
function hiddenFkKeys(c: AdminContext, model: ResolvedModel, user: AdminUser): Set<string> {
  const hidden = new Set<string>();
  for (const field of model.meta.fields) {
    const slug = field.foreignKey?.slug;
    const ref = slug === undefined ? undefined : c.var.state.models.get(slug);
    if (ref !== undefined && !can(ref, "view", user)) hidden.add(field.key);
  }
  return hidden;
}

/** FK 列ごとの参照行ラベル: 列あたり `getMany` 1回で、行ごとには引かない。 */
async function loadFkLabels(
  c: AdminContext,
  model: ResolvedModel,
  rows: DbRow[],
  hidden: ReadonlySet<string>,
): Promise<Map<string, Map<string, string>>> {
  const { repo, state } = c.var;
  const labels = new Map<string, Map<string, string>>();
  for (const key of model.listDisplay) {
    const slug = model.meta.fields.find((f) => f.key === key)?.foreignKey?.slug;
    if (slug === undefined || hidden.has(key) || Object.hasOwn(model.formatters, key)) continue;
    const ref = state.models.get(slug);
    if (ref === undefined) continue;
    const values = new Set<string>();
    for (const row of rows) {
      const v = row[key];
      if (v !== null && v !== undefined) values.add(String(v));
    }
    const byPk = new Map<string, string>();
    for (const refRow of await repo.getMany(ref.meta, [...values])) {
      byPk.set(String(refRow[ref.meta.pk.key]), ref.toString(refRow));
    }
    labels.set(key, byPk);
  }
  return labels;
}

type Choice = { label: string; value: string };

async function filterChoices(c: AdminContext, field: FieldMeta): Promise<Choice[] | null> {
  const { t } = c.var;
  if (isDateFilter(field)) return DATE_PRESETS.map((p) => ({ label: t[p.label], value: p.value }));
  if (field.kind === "boolean") {
    return [
      { label: t.yes, value: "1" },
      { label: t.no, value: "0" },
    ];
  }
  if (field.kind === "enum") return (field.enumValues ?? []).map((v) => ({ label: v, value: v }));
  const slug = field.foreignKey?.slug;
  const ref = slug === undefined ? undefined : c.var.state.models.get(slug);
  if (ref === undefined) return null;
  const options = await c.var.repo.options(ref.meta, {
    limit: FK_FILTER_LIMIT,
    ordering: defaultOrdering(ref),
    toLabel: ref.toString,
  });
  return options.map((o) => ({ label: o.label, value: o.value }));
}

/** `GET ${prefix}/:model/`: 1モデルの検索・フィルタ・並び順・ページ送り。 */
export async function listHandler(c: AdminContext): Promise<Response> {
  const found = modelOr404(c, c.req.param("model") ?? "");
  if (found instanceof Response) return found;
  const model = found;
  const user = requireUser(c);
  const { repo, state, t } = c.var;
  if (!can(model, "view", user)) return errorPage(c, 403, t.forbidden);

  const { prefix, timeZone } = state.config;
  const listUrl = `${prefix}/${model.slug}/`;
  const url = new URL(c.req.url);
  const params = url.searchParams;

  const searchable = model.searchFields.length > 0;
  // NUL は PostgreSQL が拒否する。切り詰めはコードポイント数なので、サロゲートペアを割らない。
  const q = searchable
    ? Array.from((params.get("q") ?? "").replaceAll("\u0000", "").trim())
        .slice(0, SEARCH_MAX_LENGTH)
        .join("")
    : null;
  // password 列は並べ替えもリンクもしない: `o`・セル・ヘッダの唯一の出所。
  const masked = new Set(model.listDisplay.filter((key) => model.widgets[key] === "password"));
  const userOrdering = parseOrdering(
    params.get("o"),
    model.listDisplay.filter((key) => !masked.has(key)),
  );
  const ordering = userOrdering.length > 0 ? userOrdering : defaultOrdering(model);
  const hiddenFk = hiddenFkKeys(c, model, user);
  const filters: Record<string, string> = {};
  for (const key of model.listFilter) {
    if (hiddenFk.has(key)) continue;
    const value = params.get(`f_${key}`);
    if (value !== null && value !== "") filters[key] = value;
  }
  const page = parsePage(params.get("p"));

  const { rows, total } = await repo.list(model.meta, {
    ...(q === null || q === "" ? {} : { q }),
    searchFields: model.searchFields,
    filters,
    ordering,
    page,
    perPage: model.listPerPage,
  });

  const fkLabels = await loadFkLabels(c, model, rows, hiddenFk);
  const fieldByKey = new Map(model.meta.fields.map((f) => [f.key, f]));
  const changeHref = (row: DbRow) => `${listUrl}${enc(row[model.meta.pk.key])}/change/`;

  const tableRows: ListPageProps["rows"] = rows.map((row) => {
    const cells = model.listDisplay.map((key): Cell => {
      const field = fieldByKey.get(key);
      if (field === undefined) return { text: "-" };
      const value = row[key];
      const fkLabel =
        value === null || value === undefined ? undefined : fkLabels.get(key)?.get(String(value));
      const formatter = model.formatters[key];
      const cellArgs = {
        field,
        value,
        row,
        tz: timeZone,
        t,
        masked: masked.has(key),
        ...(formatter === undefined ? {} : { formatter }),
        ...(fkLabel === undefined ? {} : { fkLabel }),
      };
      const text = formatCell(cellArgs);
      const bool = cellBoolean(cellArgs);
      const mark = bool === undefined ? {} : { bool };
      if (model.listDisplayLinks.includes(key)) return { text, ...mark, href: changeHref(row) };
      const refSlug = field.foreignKey?.slug;
      if (
        refSlug !== undefined &&
        !hiddenFk.has(key) &&
        !masked.has(key) &&
        formatter === undefined &&
        value !== null &&
        value !== undefined
      ) {
        return { text, ...mark, href: `${prefix}/${refSlug}/${enc(value)}/change/` };
      }
      return { text, ...mark };
    });
    return { pk: String(row[model.meta.pk.key]), cells };
  });

  const columns = model.listDisplay.map((key) => {
    if (masked.has(key)) return { key, sort: "none" as const, sortHref: null };
    const entry = userOrdering.find((i) => i.key === key);
    const sort: SortState = entry === undefined ? "none" : entry.desc ? "desc" : "asc";
    return { key, sort, sortHref: sortHref(listUrl, params, key, sort) };
  });

  const filterProps: ListPageProps["filters"] = [];
  for (const key of model.listFilter) {
    const field = fieldByKey.get(key);
    if (field === undefined || hiddenFk.has(key)) continue;
    const choices = await filterChoices(c, field);
    if (choices === null) continue;
    // boolean・enum・date のフィルタでは `buildFilters` が未知の値を無視するので「すべて」でよい。
    // 選択肢に無い有効な FK キーは絞り込みに効き、「すべて」が選択状態に見える (許容、decision 033 item 5)。
    const active = choices.find((ch) => ch.value === filters[key])?.value ?? null;
    const param = `f_${key}`;
    filterProps.push({
      key,
      choices: [{ label: t.all, value: null }, ...choices].map((ch) => ({
        label: ch.label,
        href: withQuery(listUrl, params, { [param]: ch.value }),
        selected: ch.value === active,
      })),
    });
  }

  const actions: ListPageProps["actions"] = [];
  if (can(model, "delete", user)) {
    actions.push({ name: "delete_selected", label: t.deleteSelected });
  }
  if (can(model, ACTION_PERMISSION, user)) {
    for (const a of model.actions) actions.push({ name: a.name, label: a.label });
  }

  const pages = Math.max(1, Math.ceil(total / model.listPerPage));
  return renderPage(c, 200, (flash) =>
    jsx(ListPage, {
      ...pageChrome(c, model.label, [{ label: model.label }], flash),
      wide: true,
      model: { slug: model.slug, label: model.label },
      columns,
      rows: tableRows,
      q,
      filters: filterProps,
      actions,
      canAdd: can(model, "add", user),
      page,
      pages,
      total,
      pageHref: (n: number) => withQuery(listUrl, params, { p: String(n) }),
      backQuery: url.search,
    }),
  );
}
