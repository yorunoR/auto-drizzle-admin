import { jsx } from "hono/jsx";
import { can } from "../request/permissions.js";
import { DashboardPage } from "../views/dashboard.js";
import { type AdminContext, pageChrome, renderPage, requireUser } from "./context.js";

/** `GET ${prefix}/`: 閲覧できるモデルを登録順に並べる。 */
export function dashboardHandler(c: AdminContext): Promise<Response> {
  const user = requireUser(c);
  const { t } = c.var;
  const models = [...c.var.state.models.values()]
    .filter((m) => can(m, "view", user))
    .map((m) => ({ slug: m.slug, label: m.label, canAdd: can(m, "add", user) }));
  return renderPage(c, 200, (flash) =>
    jsx(DashboardPage, {
      ...pageChrome(c, t.home, [], flash),
      // ダッシュボード自身が Home なので、パンくずはリンクにしない。
      breadcrumbs: [{ label: t.home }],
      models,
    }),
  );
}
