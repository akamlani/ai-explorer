# Knowledge Explorer Sidebar Implementation Plan

> **For agentic workers:** Steps use checkbox (`- [ ]`) syntax for tracking. Execute task by task; each task ends with `make ci` green and a commit.

**Goal:** Add a sidebar with one icon-and-label entry per page; each entry opens its own route, served by a plain TypeScript server.

**Architecture:** A pure `core` module loads the nav items from YAML (`NavConfig`) and provides the nav helpers (`Nav`). A `web` layer renders the sidebar and page shell as HTML strings. A `node:http` server maps each route to a page. No framework.

**Tech Stack:** TypeScript (local), `tsx`, Node built-in test runner, `yaml` (config parsing), `lucide-static` (icon SVG strings), Biome.

**Spec:** `docs/knowledge_explorer_sidebar/2026-12-17-sidebar-design.md`

## Global Constraints

- `config/apps/explorer/nav.yaml` is the only place sidebar entries are defined. `NavConfig` (in `apps/explorer/src/core/nav.ts`) loads it, and the caller passes the file.
- Every icon has a text label; collapsed items expose it as `title` and `aria-label`.
- Exactly one nav item has `aria-current="page"`: the one matching the request path.
- Routes are real links; the sidebar works without JavaScript.
- Install with `npm install`; never run `make install` for this work.
- README is updated before the code it documents, per `AGENTS.md`.

## Task 1: Nav model and icons

**Files:**
- Create: `apps/explorer/src/core/types.ts`, `apps/explorer/src/core/nav.ts`, `apps/explorer/src/core/icons.ts`, `config/apps/explorer/nav.yaml`, `apps/explorer/tests/core/nav.test.ts`, `.claude/rules/guidelines/styles/style_typescript.md`
- Modify: `tsconfig.json`, `biome.json`, `README.md`

**Interfaces:**
- Produces: `NavGroupId`, `NavItem`, `KnowledgeRepository`, `RepositorySource` (types); `NavConfig.load(file: string | URL)` and `NavConfig.parse(text: string)`, each returning a `NavConfig` with `items: readonly NavItem[]`; `new Nav(items)` with `groups(): Map<NavGroupId, NavItem[]>` and `findActive(path): NavItem | undefined`; `iconSvg(name: string): string`.

- [x] **Step 1: README first.** Add a "Knowledge Explorer" usage line (`make serve`, added in Task 3) and `apps/explorer/` to File Structure.
- [x] **Step 2: Scope tooling.** Add `apps/**/*.ts` to `tsconfig.json` `include` and to `biome.json` `files.includes`.
- [x] **Step 3: Implement.**
  - `types.ts`: the models from the design, and `NAV_GROUP_IDS` (from which `NavGroupId` is derived).
  - `config/apps/explorer/nav.yaml`: the 11 entries from the design table.
  - `nav.ts`: `NavConfig` reads and validates the YAML, naming the entry and field on error. `Nav.findActive` matches a route exactly or as a path prefix followed by `/`, preferring the longest match.
  - `icons.ts`: `iconSvg(name)` looks up `lucide-static` by name and throws on unknown names. Install `yaml` and `lucide-static` with `npm install` (never `make install`).
- [x] **Step 4: Write the tests** in `apps/explorer/tests/core/nav.test.ts`, and extend the `package.json` `test` script so it also runs `apps/*/tests/**/*.test.ts`:
  - Every nav item has a unique `id`, a unique `route`, a non-empty `label` and `description`, and an `icon` that `iconSvg` resolves to an `<svg` string.
  - Each group has at most 7 items, and the only `footer` item is Settings.
  - `nav.findActive("/explorer/a/b")` returns Explorer; `nav.findActive("/")` returns Home; `nav.findActive("/nope")` and `nav.findActive("/explorerx")` return `undefined`.
  - `nav.groups()` preserves item order within each group.
  - `NavConfig.parse` rejects an empty or missing `nav` list and names the entry and field of a malformed entry; `iconSvg` throws on an unknown name.
- [x] **Step 5: Run the tests.** `npm test` runs the new file and the 4 groups pass. To confirm the tests can fail, temporarily break one expectation (for example, an Explorer route typo) and check that `npm test` fails, then revert it.
- [x] **Step 6: Run `make test` and `make lint`.** Fix any Biome findings.
- [x] **Step 7: Commit** `README.md`, `tsconfig.json`, `biome.json`, `apps/explorer/src/core/*`, `apps/explorer/tests/core/nav.test.ts`, `package.json`, `package-lock.json`. Message: `Add sidebar nav model and icons`.

## Task 2: Sidebar and page rendering

**Files:**
- Create: `apps/explorer/src/ui/utils.ts`, `apps/explorer/src/ui/sidebar.ts`, `apps/explorer/src/ui/page.ts`, `apps/explorer/src/ui/templates/page.html`, `apps/explorer/src/ui/templates/sidebar.html`, `apps/explorer/tests/ui/sidebar.test.ts`

**Interfaces:**
- Consumes: `Nav`, `NavConfig`, `iconSvg` from Task 1.
- Produces: `class Sidebar { constructor(items: readonly NavItem[], repository?: KnowledgeRepository); render(activePath: string): string }`; `class Page { constructor(items: readonly NavItem[], repository?: KnowledgeRepository); render(item: NavItem): string }` (a full `<!DOCTYPE html>` document).

- [x] **Step 1: Implement**, one file at a time. Markup lives in `templates/`, not in the code: `Template.load(file, id?)` in `utils.ts` fills `{{x}}` (escaped) and `{{{x}}}` (trusted HTML), re-indented; `escapeHtml` is the one shared escape helper. `Sidebar.render` fills the repository header (badge icon), one group per nav group with its section label, and the footer with Settings; the active link gets `aria-current="page"` and the others `aria-current="false"`. Separators between groups and hiding of empty section labels are left to the Task 3 CSS. `Page.render` wraps the sidebar and a `<main>` placeholder (title, description, empty state) and links `styles.css` and `client.js`.
- [x] **Step 2: Write the tests** in `apps/explorer/tests/ui/sidebar.test.ts`:
  - `new Sidebar(items).render("/explorer")` is a `<nav>` with `aria-label="Primary"` and has exactly one `aria-current="page"`, on the Explorer link.
  - Every nav link has an `aria-label` equal to its label, and a `title` equal to its label.
  - Every `href` is the item's `route`.
  - With a local `repository`, the output contains `data-source="local"`; with a remote one, `data-source="remote"`; with none, no `data-source`. A repository name with markup is escaped.
  - `new Page(items).render(home)` returns a document containing `<main` and the sidebar, and the page title text.
- [x] **Step 3: Run the tests.** `npm test` runs the new file and all tests pass. To confirm the tests can fail, temporarily break one expectation (for example, drop `aria-current` from the active link) and check that `npm test` fails, then revert it.
- [x] **Step 4: Run `make test` and `make lint`.** Expect all tests passing.
- [x] **Step 5: Commit.** Message: `Render sidebar and page shell`.

## Task 3: Server, client, and styles

**Files:**
- Create: `apps/explorer/src/services/server.ts`, `apps/explorer/src/services/config.ts`, `apps/explorer/cli/main.ts`, `config/apps/explorer/server.yaml`, `apps/explorer/src/services/client.ts`, `apps/explorer/cli/client.ts`, `apps/explorer/src/ui/styles.css`, `apps/explorer/tests/services/server.test.ts`
- Modify: `apps/explorer/src/ui/templates/sidebar.html`, `Makefile`, `README.md`, `AGENTS.md`

**Interfaces:**
- Consumes: `Page`, `Nav`, `NavConfig`.
- Produces: `class ExplorerServer { constructor(items: readonly NavItem[], repository?: KnowledgeRepository); handle(method: string, url: string): Reply; listen(config: { host; port }): http.Server }`; `class ServerConfig { static load(file); static parse(text); host; port; url(port?: number): string }`; `SidebarToggle.storage(read): Store`; `make serve`.

- [x] **Step 1: README first.** Add `make serve` to Usage and `apps/explorer/src/ui/` to File Structure. Add the sidebar rule to `AGENTS.md` (one line linking to the README section).
- [x] **Step 2: Implement.**
  - `services/server.ts`: `ExplorerServer.handle` resolves each request with `nav.findActive` (non-matching requests get 404, non-GET/HEAD get 405) and serves `/styles.css` and `/client.js` from `src/ui/`; `listen` wires it to `node:http`.
  - `cli/main.ts`: the entry point for `make serve`. `main()` loads `nav.yaml` and `server.yaml` and listens, then prints the link using the port from `server.address()` (so `port: 0` gives a usable link); it runs only when the file is run directly (it compares `process.argv[1]` with its own path, since `import.meta.main` is undefined under `tsx`), so importing it starts nothing.
  - `services/config.ts` and `config/apps/explorer/server.yaml`: `ServerConfig` loads and validates `host` (non-empty string) and `port` (integer 0–65535). `url(port = this.port)` builds the base URL and puts an IPv6 host in brackets (`http://[::1]:3000`). No host or port is hardcoded in code; `make serve` reads `server.yaml`.
  - `services/client.ts`: a `SidebarToggle` class (it takes `<body>` and a storage object, so tests can use fakes) that reads and writes `localStorage` key `sidebar:collapsed`; toggles a `data-collapsed` attribute on `<body>`; binds `Cmd/Ctrl+B`. `SidebarToggle.storage(() => localStorage)` returns the real store, or an in-memory one when reading `localStorage` throws (blocked storage), so the toggle still works without saving. It only defines the class, so tests can import it without a DOM.
  - `cli/client.ts`: the browser entry. It imports `SidebarToggle`, creates it with `document.body` and `SidebarToggle.storage(() => localStorage)`, then calls `restore()` and `bind()`. The server serves it as `/client.js` and serves `services/client.ts` at its own `.ts` path, so the browser can resolve the import.
  - `templates/sidebar.html`: add a toggle button with `data-sidebar-toggle`, an icon, and `aria-label="Toggle sidebar"` to the sidebar header. `SidebarToggle` keeps its `aria-expanded` in step with the state.
  - `styles.css`: icon rail when collapsed, visible focus rings, an active-item indicator. Below 768px the icon rail keeps its column, so the toggle button stays reachable, and the expanded sidebar floats over the page. Plain CSS with custom properties on `:root` (colors, sizes, and shared spacing, border, and focus-ring values), styled by class or data attribute rather than element nesting (the sidebar list is `.nav-list`, icons are `.lucide`), following `style_css.md`; Tailwind CSS is deferred to Phase 3 (the Next.js app), so do not add it here.
  - `Makefile`: `serve` runs `$(NPM) run dev -- apps/explorer/cli/main.ts`. Add to `.PHONY` and `help`.
- [x] **Step 3: Write the tests** `apps/explorer/tests/services/server.test.ts`. It starts `new ExplorerServer(items).listen({ host: "127.0.0.1", port: 0 })`, then:
  - `GET` on each nav item route returns 200 with `text/html` and the sidebar markup.
  - `GET /missing` returns 404.
  - `GET /explorer/a/b` returns 200 with Explorer active.
- [x] **Step 4: Run the tests.** `npm test` runs the new file and all tests pass. To confirm the tests can fail, temporarily break one expectation (for example, return 200 for an unknown route) and check that `npm test` fails, then revert it.
- [x] **Step 5: Run `make test`, `make lint`, `make ci`.** All green.
- [x] **Step 6: Manual check.** Run `make serve`, open each route in a browser, check the collapse toggle, `Cmd/Ctrl+B`, persistence after reload, and Tab order. Record the result in the PR.
- [x] **Step 7: Commit.** Message: `Serve sidebar pages and add collapse behavior`.

## Task 4: Responsive layouts and devices

Task 3 ships one breakpoint (768px). This task tunes the layout across screen sizes, input types, and devices.

**Files:**
- Modify: `apps/explorer/src/ui/styles.css`, `apps/explorer/src/ui/templates/page.html`, `apps/explorer/src/services/client.ts`, `README.md` (if a new convention appears)
- Test: `apps/explorer/tests/ui/sidebar.test.ts`, `apps/explorer/tests/services/client.test.ts`

**Interfaces:**
- Consumes: `SidebarToggle`, the `data-collapsed` attribute, and the CSS custom properties from Task 3.
- Produces: named breakpoints as custom properties or comments in `styles.css`, used by every media query.

- [ ] **Step 1: Decide the layout per size.** Write a short table in the design doc for each size: phone (under 768px), tablet (768–1023px), laptop (1024–1439px), and wide (1440px and up). For each, give the default sidebar state (rail, expanded, or overlay), whether the expanded sidebar pushes the page or floats over it, and the content width.
- [ ] **Step 2: Default state by size.** With no saved choice, `SidebarToggle.restore()` starts collapsed on phones and expanded on wider screens (via `matchMedia`). A saved choice still wins.
- [ ] **Step 3: Touch and pointer.** Touch targets at least 44px on coarse pointers (`@media (pointer: coarse)`). On a phone, tapping outside the expanded sidebar or pressing `Escape` closes it. Tooltips (`title`) are not the only label on touch devices.
- [ ] **Step 4: Device details.** Safe-area insets for notched phones (`env(safe-area-inset-*)`), `100dvh` instead of `100vh` for mobile browser bars, landscape phones, and a readable maximum line length for `<main>` on wide screens.
- [ ] **Step 5: Avoid the flash.** Apply the saved state before first paint (a small inline script in `page.html`, or a server-rendered attribute), so a collapsed sidebar does not flash expanded on load.
- [ ] **Step 6: Write the tests.** `SidebarToggle` with a fake `matchMedia` picks the right default per size, and a saved choice overrides it. `Escape` closes the overlay.
- [ ] **Step 7: Manual check** in Chrome device emulation at each size in Step 1, plus one real phone if available: rail, overlay, toggle, `Cmd/Ctrl+B`, focus order, and no horizontal scrolling. Record the result in the PR.
- [ ] **Step 8: Run `make ci`** and **commit.** Message: `Tune sidebar layout for screen sizes and devices`.

## Self-Review

- **Spec coverage:** the 11 nav items and icons (Task 1); grouping, labels, `aria-current`, source badge (Task 2); one route per icon, collapse, `Cmd/Ctrl+B`, persistence, narrow-screen rail (Task 3); layouts per screen size, touch, and devices (Task 4); README and AGENTS updates in the tasks that need them.
- **Consistency:** names are `Nav`, `NavConfig`, `findActive`, `groups`, `iconSvg`, `Sidebar`, `Page`, `ExplorerServer` in every task.
- **Deferred:** remote source types, page content, Next.js and the template split are later plans.
