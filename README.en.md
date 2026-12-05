# auto-drizzle-admin

[日本語](README.md) | [English](README.en.md)

A Django Admin-style, server-rendered CRUD admin for Drizzle ORM tables. It runs on
Hono + Hono JSX, and the only client-side JavaScript is the single "select all" script.

This repository holds the library itself (`app/`) and the design notes (`docs/`).
Development happens inside a Docker container.

## Layout

```
app/        the library (npm package auto-drizzle-admin)
  src/      implementation
  test/     tests and fixtures
  example/  demo with users / posts / tags
docs/       plan and per-phase notes
  plan.md       the overall plan, and why it was built in this order
  phases/       per-phase "what was built / what was learned / decisions"
scripts/    container scripts (hermes.sh)
Dockerfile / compose.yaml / Makefile / changelog.config.js
AGENTS.md   conventions for working in this repository
```

## What it does

- List: search, filters, ordering, pagination. All state lives in the URL
- Forms: add and change. A widget only decides appearance; how a value is parsed
  depends solely on the column type
- Delete: single and bulk, both behind a confirmation page
- Auth: built-in login (your own `verifyCredentials`) or `getUser` from the host app
- Permissions: `view` / `add` / `change` / `delete`, per model and per user
- i18n: en / ja. Every string comes from a dictionary, and HTML is escaped automatically

## Requirements

```
Node.js >= 22
drizzle-orm ^0.45.3
hono ^4.13.13
```

## Install

The package is not published to a registry, and `dist/` is not committed, so install it from a
**release tarball**.

```sh
pnpm add "https://github.com/yorunoR/auto-drizzle-admin/releases/download/v0.1.0/auto-drizzle-admin-0.1.0.tgz" \
  drizzle-orm hono
```

Pushing a `v*` tag makes CI run `pnpm pack` and attach the tarball to the release. `prepack`
builds `dist/` before packing, so no build artifacts live in the repository.

Installing straight from git also works, but pnpm 12 does not run dependency build scripts by
default.

```sh
pnpm add "github:yorunoR/auto-drizzle-admin#path:/app" drizzle-orm hono
# → ERR_PNPM_GIT_DEP_PREPARE_NOT_ALLOWED. The consumer must add the allowBuilds key
#    (it includes the commit hash) to pnpm-workspace.yaml, or run `pnpm approve-builds`
```

`drizzle-orm` and `hono` are peer dependencies, so install them alongside the package.

## Usage

```ts
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { Hono } from "hono";
import { createAdmin } from "auto-drizzle-admin";
import { authors, posts } from "./schema.js";

const db = drizzle(new Database("app.sqlite"));

const admin = createAdmin({
  db,
  dialect: "sqlite",                 // "sqlite" | "postgres"
  basePath: "/admin",
  secret: process.env.ADMIN_SECRET!, // 32+ chars. Signs the session and flash cookies
  auth: {
    verifyCredentials: async (username, password) => {
      const user = await findUser(username, password); // your implementation
      return user ? { id: user.id, name: user.name } : null;
    },
  },
});

admin.register(authors, {
  listDisplay: ["id", "name", "email"],
  searchFields: ["name", "email"],
  ordering: ["-id"],
  toString: (row) => row.name,
});

admin.register(posts, {
  listDisplay: ["id", "title", "authorId"],
  listFilter: ["authorId"],
  listPerPage: 20,
});

const app = new Hono();
app.route("/admin", admin.app);   // the registry is finalized on first access
export default app;
```

Call `admin.register` before the first read of `admin.app` / `admin.fetch`. A later call throws
`auto-drizzle-admin: register() must be called before admin.app / admin.fetch is used`.

## Configuration (`createAdmin`)

| Key | Default | Description |
| --- | --- | --- |
| `db` | — | The Drizzle DB instance. Passed to hooks and actions as is |
| `dialect` | — | `"sqlite"` or `"postgres"` |
| `basePath` | — | Must start with `/`. `"/"` is normalized to `""` |
| `secret` | — | 32+ characters. A key is derived per cookie and per `basePath` |
| `auth` | — | Either `verifyCredentials` (built-in) or `getUser` (external) |
| `siteTitle` | `Site administration` | Header text and `<title>` |
| `timeZone` | host default | IANA name. Used to display and parse date-times and for the "today" date filter |
| `sessionMaxAgeSec` | `28800` | At most `34560000` (400 days) |
| `publicOrigin` | `null` | The browser-facing origin behind a proxy. Also decides `Secure` |

## Registering a model (`admin.register`)

| Key | Description |
| --- | --- |
| `slug` / `label` | URL and page names. Default to the table name |
| `listDisplay` | Columns shown in the list, in order |
| `listDisplayLinks` | Columns that link to the change page |
| `searchFields` | Search targets. No search box when empty |
| `listFilter` | List filters. Only boolean / enum / date / FK columns |
| `ordering` | Default order. `"-key"` is descending; an array for several keys |
| `listPerPage` | Rows per page. 1–500, default `50` |
| `fields` / `exclude` / `fieldsets` | Which columns the form shows, and how they are grouped (`fields` and `fieldsets` cannot be combined) |
| `readonlyFields` | Columns rendered read-only |
| `widgets` | Per-column widget override. Only the widgets allowed for the column |
| `formatters` / `toString` | List cell formatting / the row label |
| `validate` | `(data, ctx) => errors`. Keys of editable fields become field errors, others form errors |
| `hooks` | `beforeSave` / `afterSave` / `beforeDelete` |
| `permissions` | `view` / `add` / `change` / `delete` |
| `actions` | Bulk actions as `{ name, label, confirm?, run }` |

## Routes

```
GET  ${basePath}/                     dashboard
GET  ${basePath}/:model/              list (?q= &f_<key>= &o= &p=)
POST ${basePath}/:model/              bulk action (action / _selected / _confirm)
GET  ${basePath}/:model/add/          add form
POST ${basePath}/:model/add/          add
GET  ${basePath}/:model/:pk/change/   change form
POST ${basePath}/:model/:pk/change/   change
GET  ${basePath}/:model/:pk/delete/   delete confirmation
POST ${basePath}/:model/:pk/delete/   delete
GET|POST ${basePath}/login/           login (built-in only)
POST ${basePath}/logout/              logout (built-in only)
POST ${basePath}/_lang/               language switch
GET  ${basePath}/static/admin.css     stylesheet
```

## Security

- Form POSTs are checked against Origin / `Sec-Fetch-Site` and a per-session CSRF token
- Cookies are `HttpOnly` + `SameSite=Lax`; `Secure` only when `publicOrigin` is https
- Read-only columns and unknown body keys are never read (mass-assignment protection)
- A password-widget value never reaches the HTML: not in the list, the form, or a 400 re-render
- Database errors are shown only by class (unique / foreignKey / notNull / other); SQL and bound
  parameters are never displayed
- Responses carry `Content-Security-Policy`, `X-Frame-Options: DENY`,
  `Referrer-Policy: same-origin`, `X-Content-Type-Options: nosniff` and `Cache-Control: no-store`

## Quick start

```sh
cd app
pnpm install
pnpm example      # http://127.0.0.1:3000/admin/  admin / admin
```

`pnpm example` seeds users / posts / tags into an in-memory SQLite database.
Configure it with `HOST` / `PORT` / `ADMIN_PASSWORD` / `ADMIN_SECRET`.

## Development commands

Run these in `app/`.

```sh
pnpm test        # vitest
pnpm typecheck   # tsc --noEmit
pnpm lint        # biome
pnpm build       # rebuild dist/
pnpm format      # biome check --write
```

## Container

```sh
make up      # docker compose up
make b       # bash inside the container
make oc      # opencode inside the container
make ha      # Hermes Agent inside the container (first run needs network and a few minutes)
make stop / make down / make build
```

## Documentation

- `docs/plan.md` — the overall plan, and why it was built in this order
- `docs/phases/NN-*.md` — per-phase notes
- `AGENTS.md` — conventions for people changing this repository (layers, contracts, tests)
