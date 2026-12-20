# Knowledge Explorer Sidebar — Design

Date: 2026-12-17
Status: Approved (plan mode, 2026-12-17)

## Intent

A UI for exploring knowledge repositories: local folders with nested subdirectories, or remote sources. This phase covers only the **sidebar**. Each sidebar icon opens its own page; the pages are placeholders for now.

## Goals

- One sidebar entry per page, each with an icon and a text label.
- Each icon opens a real route (full page load), so a page can be linked, bookmarked and reloaded.
- A single source of truth for sidebar entries (`config/apps/explorer/nav.yaml`, loaded by `NavConfig`).
- Works in plain TypeScript now, with no framework, and is portable to Next.js + Shadcn later.

## Non-goals

- Page content (Repositories, Explorer, Search, and so on). Each gets its own plan.
- Remote source types. The user has not chosen them yet; `KnowledgeRepository.source` stays generic.
- Next.js, Tailwind, and the modular `packages/` split. Those are Phases 2 and 3.

## Anti-goals

- Sidebar entries defined in more than one place.
- Icons without a text label, or with no tooltip and `aria-label` when collapsed.
- A sidebar that needs JavaScript to navigate. Links must work without it.

## Sidebar: pages and icons

Eleven destinations, more than the 3–7 a flat navigation rail handles well (Material 3 navigation rail; NN/g on menu length). So they are grouped under section labels, with Settings pinned to the footer. This follows the VS Code Activity Bar convention: primary views on top, settings at the bottom.

| Group | Page | Route | Lucide icon | Purpose |
|---|---|---|---|---|
| Explore | Home | `/` | `House` | Overview: recent items, repository health, quick links |
| Explore | Repositories | `/repositories` | `Library` | Add and manage sources: local folders and remote sources |
| Explore | Explorer | `/explorer` | `FolderTree` | Browse a repository's directory tree and preview files |
| Explore | Search | `/search` | `Search` | Full-text search (later semantic) across repositories |
| Explore | Graph | `/graph` | `Network` | Links and relationships between documents and folders |
| Organize | Collections | `/collections` | `Bookmark` | Tags, bookmarks, and saved sets across repositories |
| Organize | Activity | `/activity` | `History` | Recent changes and sync events |
| Organize | Metadata & Versioning | `/metadata` | `GitCommitVertical` | Front-matter, metadata, and version history per document |
| Analyze | Drift Monitoring | `/drift` | `Radar` | Detect change drift between snapshots or sources over time |
| Analyze | Gap Analysis | `/gaps` | `ScanSearch` | Find missing, stale, or uncovered topics and documents |
| Footer | Settings | `/settings` | `Settings` | Preferences, source credentials, appearance |

Icons come from Lucide, which is Shadcn's default set, so the Next.js phase reuses the same names. All 13 icons used here (including the source badges below) were checked against `lucide-static`.

**Sidebar header:** a repository switcher for the active repository, with a source badge: `FolderOpen` for local, `Cloud` for remote.

## Best practices applied

- **Labels with icons.** Every icon has a text label. When collapsed, the label becomes a tooltip (`title`) and an `aria-label` (NN/g on icon-only navigation).
- **Landmarks and state.** The sidebar is `<nav aria-label="Primary">`. The active link gets `aria-current="page"` and a visible indicator (WAI-ARIA navigation pattern).
- **Keyboard.** Every item is a link reachable with Tab and shows a focus ring.
- **Collapse.** The sidebar collapses to an icon rail. State persists in `localStorage`; if the browser blocks storage, the toggle falls back to an in-memory store and still works for that visit. `Cmd/Ctrl+B` toggles it (the Shadcn Sidebar shortcut, so Phase 3 behaves the same). On narrow screens the icon rail stays visible, so the toggle is always reachable, and the expanded sidebar floats over the page. Tuning per screen size, touch, and device is plan Task 4.
- **One meaning per icon.** Each icon is used once. Section labels are hidden when collapsed and replaced by separators.

## Approach

**Chosen:** plain TypeScript, server-rendered HTML from a small `node:http` server. Pure functions for the nav model, so they are easy to test. Each icon is an ordinary link, so it launches a separate page.

**Rejected for now:**
- **Next.js + Shadcn now.** This repo is a plain TypeScript template with no framework. Next.js needs its own tsconfig and build layout, and the user asked to start without it.
- **A client-side single-page app.** Routes would live in JavaScript state, not in URLs, which breaks the "each icon launches a page" requirement.

## Design

### Files

```text
apps/explorer/src/core/types.ts       NavGroupId, NavItem, KnowledgeRepository, RepositorySource
apps/explorer/src/core/nav.ts         NavConfig (loads and validates YAML), Nav (groups, findActive)
config/apps/explorer/nav.yaml         sidebar entries: the single source of truth
config/apps/explorer/server.yaml      web server host and port: no connection details in code
apps/explorer/src/core/icons.ts       iconSvg(name) -> SVG string, from lucide-static
apps/explorer/src/ui/sidebar.ts       Sidebar class: render(activePath) -> HTML string
apps/explorer/src/ui/page.ts          Page class: render(item) -> full HTML document
apps/explorer/src/ui/utils.ts         escapeHtml, Template (loads templates/*.html, fills {{x}} and {{{x}}})
apps/explorer/src/ui/templates/       page.html, sidebar.html (one <template id> block per fragment)
apps/explorer/src/services/server.ts  ExplorerServer: one route per nav item, /styles.css, /client.js, else 404
apps/explorer/src/services/config.ts  ServerConfig: host and port from config/apps/explorer/server.yaml; url(port) builds the link (IPv6 bracketed)
apps/explorer/src/services/client.ts  SidebarToggle: collapse toggle, localStorage (in-memory fallback), Cmd/Ctrl+B
apps/explorer/cli/client.ts           browser entry (served as /client.js): creates SidebarToggle with SidebarToggle.storage(), restore(), bind()
apps/explorer/cli/main.ts             entry point for make serve: loads the configs, listens, prints the real port's link (runs only when run directly)
apps/explorer/src/ui/styles.css       plain CSS, shared values as custom properties on :root, styled by class (Tailwind is deferred to Phase 3)
apps/explorer/tests/core/nav.test.ts
apps/explorer/tests/ui/sidebar.test.ts
```

Markup stays out of the render classes: `Sidebar` and `Page` load HTML from `templates/` and fill in values. `{{x}}` inserts escaped text and `{{{x}}}` inserts trusted HTML (icons, nested fragments), re-indented so the output stays readable. Group separators and the empty footer heading are CSS concerns (`.nav-group + .nav-group`, `.nav-section-label:empty`). `tsc` does not copy `.html` files into `dist/`, so run from source with `tsx` (as `make serve` does).

### Models

- `NavGroupId = "explore" | "organize" | "analyze" | "footer"`
- `NavItem { id, label, route, icon, group, description }`
- `RepositorySource = { kind: "local"; path: string } | { kind: "remote"; provider: string; url: string }`. The provider is an open string until the remote-type decision.
- `KnowledgeRepository { id, name, source }`

### Repo changes

- `README.md` is updated first: File Structure (adds `apps/`) and a "Knowledge Explorer" usage line.
- `tsconfig.json` `include` adds `apps/**/*.ts`. `biome.json` `files.includes` adds `apps/**/*.ts`. `rootDir` stays `.`.
- `yaml` and `lucide-static` are runtime dependencies, installed with `npm install`, never `make install`.
- A `make serve` target wraps `make run FILE=apps/explorer/cli/main.ts`.
- `AGENTS.md` gets one rule: sidebar entries are defined only in `config/apps/explorer/nav.yaml`.

## Later phases

- **Phase 2:** split into `packages/core` (types, `NavConfig`, `Nav`) and renderers: `apps/explorer` (the Phase 1 app, importing core) and a Next.js sibling such as `apps/explorer-next`. Npm workspaces arrive with the second package. `core` has no DOM or framework dependency.
- **Phase 3:** Next.js App Router with Shadcn `Sidebar` (`SidebarProvider`, `Sidebar collapsible="icon"`, `SidebarMenuButton` with `tooltip` and `isActive`, `SidebarTrigger`, `SidebarRail`), reading the same nav config with `lucide-react`.

## Left to the builder

- Exact CSS values, as long as focus rings and the active indicator are visible.
- Placeholder page copy, as long as each page states its purpose from the table above.
