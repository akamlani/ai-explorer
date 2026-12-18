# Knowledge Explorer Sidebar Implementation Plan

> **For agentic workers:** Steps use checkbox (`- [ ]`) syntax for tracking. Execute task by task; each task ends with `make ci` green and a commit.

**Goal:** Add a sidebar with one icon-and-label entry per page; each entry opens its own route, served by a plain TypeScript server.

**Architecture:** A pure `core` module defines `NAV_ITEMS` and the nav helpers. A `web` layer renders the sidebar and page shell as HTML strings. A `node:http` server maps each route to a page. No framework.

**Tech Stack:** TypeScript (local), `tsx`, Node built-in test runner, `lucide-static` (icon SVG strings), Biome.

**Spec:** `docs/knowledge_explorer_sidebar/2026-12-17-sidebar-design.md`

## Global Constraints

- `NAV_ITEMS` in `apps/explorer/src/core/nav.ts` is the only place sidebar entries are defined.
- Every icon has a text label; collapsed items expose it as `title` and `aria-label`.
- Exactly one nav item has `aria-current="page"`: the one matching the request path.
- Routes are real links; the sidebar works without JavaScript.
- Install with `npm install`; never run `make install` for this work.
- README is updated before the code it documents, per `AGENTS.md`.

## Task 1: Nav model and icons

**Files:**
- Create: `apps/explorer/src/core/types.ts`, `apps/explorer/src/core/nav.ts`, `apps/explorer/src/core/icons.ts`, `apps/explorer/tests/core/nav.test.ts`
- Modify: `tsconfig.json`, `biome.json`, `README.md`

**Interfaces:**
- Produces: `NavGroupId`, `NavItem`, `KnowledgeRepository`, `RepositorySource` (types); `NAV_ITEMS: readonly NavItem[]`; `groupNav(items): Map<NavGroupId, NavItem[]>`; `findActive(items, path): NavItem | undefined`; `iconSvg(name: string): string`.

- [ ] **Step 1: README first.** Add a "Knowledge Explorer" usage line (`make serve`, added in Task 3) and `apps/explorer/` to File Structure.
- [ ] **Step 2: Scope tooling.** Add `apps/**/*.ts` to `tsconfig.json` `include` and to `biome.json` `files.includes`.
- [ ] **Step 3: Implement.**
  - `types.ts`: the models from the design.
  - `nav.ts`: `NAV_ITEMS` with the 11 entries from the design table. `findActive` matches a route exactly or as a path prefix followed by `/`, preferring the longest match.
  - `icons.ts`: `iconSvg(name)` looks up `lucide-static` by name and throws on unknown names. Install `lucide-static` with `npm install` (never `make install`).
- [ ] **Step 4: Write the tests** in `apps/explorer/tests/core/nav.test.ts`, and extend the `package.json` `test` script so it also runs `apps/*/tests/**/*.test.ts`:
  - Every `NAV_ITEMS` entry has a unique `id`, a unique `route`, a non-empty `label` and `description`, and an `icon` that `iconSvg` resolves to an `<svg` string.
  - Each group has at most 7 items, and the only `footer` item is Settings.
  - `findActive(NAV_ITEMS, "/explorer/a/b")` returns Explorer; `findActive(NAV_ITEMS, "/")` returns Home; `findActive(NAV_ITEMS, "/nope")` returns `undefined`.
  - `groupNav` preserves `NAV_ITEMS` order within each group.
- [ ] **Step 5: Run the tests.** `npm test` runs the new file and the 4 groups pass. To confirm the tests can fail, temporarily break one expectation (for example, an Explorer route typo) and check that `npm test` fails, then revert it.
- [ ] **Step 6: Run `make test` and `make lint`.** Fix any Biome findings.
- [ ] **Step 7: Commit** `README.md`, `tsconfig.json`, `biome.json`, `apps/explorer/src/core/*`, `apps/explorer/tests/core/nav.test.ts`, `package.json`, `package-lock.json`. Message: `Add sidebar nav model and icons`.

## Task 2: Sidebar and page rendering

**Files:**
- Create: `apps/explorer/src/web/sidebar.ts`, `apps/explorer/src/web/page.ts`, `apps/explorer/tests/web/sidebar.test.ts`

**Interfaces:**
- Consumes: `NAV_ITEMS`, `groupNav`, `findActive`, `iconSvg` from Task 1.
- Produces: `renderSidebar(opts: { items: readonly NavItem[]; activePath: string; repository?: KnowledgeRepository }): string`; `renderPage(opts: { items; activePath; repository? ; item: NavItem }): string` (a full `<!DOCTYPE html>` document).

- [ ] **Step 1: Write the failing tests** in `apps/explorer/tests/web/sidebar.test.ts`:
  - `renderSidebar` with `activePath: "/explorer"` contains `<nav aria-label="Primary"` and exactly one `aria-current="page"`, on the Explorer link.
  - Every nav link has an `aria-label` equal to its label, and a `title` equal to its label.
  - Every `href` is the item's `route`.
  - With a local `repository`, the output contains the local badge marker `data-source="local"`; with a remote one, `data-source="remote"`.
  - `renderPage` for Home returns a document containing `<main` and the sidebar, and the page title text.
- [ ] **Step 2: Run and see them fail.**
- [ ] **Step 3: Implement.** `renderSidebar` emits section labels (hidden when collapsed via a CSS class), a separator per group, the repository header with the badge icon, and the footer with Settings. It escapes all dynamic text with one shared `escapeHtml` helper. `renderPage` wraps the sidebar and a `<main>` placeholder (title, description, empty state) and links `styles.css` and `client.js`.
- [ ] **Step 4: Run `make test` and `make lint`.** Expect all tests passing.
- [ ] **Step 5: Commit.** Message: `Render sidebar and page shell`.

## Task 3: Server, client, and styles

**Files:**
- Create: `apps/explorer/src/web/server.ts`, `apps/explorer/src/web/client.ts`, `apps/explorer/src/web/styles.css`, `apps/explorer/tests/web/server.test.ts`
- Modify: `Makefile`, `README.md`, `AGENTS.md`

**Interfaces:**
- Consumes: `renderPage`, `NAV_ITEMS`.
- Produces: `createServer(port?: number): http.Server`; `make serve`.

- [ ] **Step 1: README first.** Add `make serve` to Usage and `apps/explorer/src/web/` to File Structure. Add the sidebar rule to `AGENTS.md` (one line linking to the README section).
- [ ] **Step 2: Write the failing test** `apps/explorer/tests/web/server.test.ts`. It starts `createServer(0)`, then:
  - `GET` on each `NAV_ITEMS` route returns 200 with `text/html` and the sidebar markup.
  - `GET /missing` returns 404.
  - `GET /explorer/a/b` returns 200 with Explorer active.
- [ ] **Step 3: Run and see it fail.**
- [ ] **Step 4: Implement.**
  - `server.ts`: `createServer` resolves each request with `findActive`; non-matching requests get 404.
  - `client.ts`: reads and writes `localStorage` key `sidebar:collapsed`; toggles a `data-collapsed` attribute on `<body>`; binds `Cmd/Ctrl+B`. Built into a static `client.js` response served at `/client.js`.
  - `styles.css`: icon rail when collapsed, visible focus rings, an active-item indicator, and an off-canvas drawer below 768px.
  - `Makefile`: `serve` runs `$(NPM) run dev -- apps/explorer/src/web/server.ts`. Add to `.PHONY` and `help`.
- [ ] **Step 5: Run `make test`, `make lint`, `make ci`.** All green.
- [ ] **Step 6: Manual check.** Run `make serve`, open each route in a browser, check the collapse toggle, `Cmd/Ctrl+B`, persistence after reload, and Tab order. Record the result in the PR.
- [ ] **Step 7: Commit.** Message: `Serve sidebar pages and add collapse behavior`.

## Self-Review

- **Spec coverage:** the 11 nav items and icons (Task 1); grouping, labels, `aria-current`, source badge (Task 2); one route per icon, collapse, `Cmd/Ctrl+B`, persistence, drawer (Task 3); README and AGENTS updates in the tasks that need them.
- **Consistency:** names are `NAV_ITEMS`, `findActive`, `groupNav`, `iconSvg`, `renderSidebar`, `renderPage`, `createServer` in every task.
- **Deferred:** remote source types, page content, Next.js and the template split are later plans.
