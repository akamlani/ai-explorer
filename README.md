# AI Explorer

A Knowledge Explorer for browsing and analyzing knowledge repositories, which may be local folders (with nested subdirectories) or remote sources. A sidebar links to one page per view: repositories, explorer, search, graph, collections, activity, metadata and versioning, drift monitoring, and gap analysis. The app lives in `apps/explorer/`.

Built in plain TypeScript using native ESM (`"type": "module"`, `NodeNext`) with TypeScript and `tsx` installed locally. Do not install TypeScript globally. A Next.js version is planned (see `docs/knowledge_explorer_sidebar/`).

**Requirements:** Node.js, npm, make. Developer tools: jq, GitHub CLI (`gh`), Claude Code CLI; see `make install_tools`.

## Setup

```sh
make help           # list Makefile targets
make install_tools  # install jq and gh if missing via brew/apt/dnf/etc. (override: PKG_INSTALL="..."); checks claude and gh auth; prints Claude GitHub App steps
make install        # npm init, install typescript + tsx (dev), set ESM, add build/dev/typecheck/watch scripts
```

## Usage

```sh
make info                               # Node, npm, and local tsc versions
make build                              # npm run build: compile apps/ to dist/ (rootDir is ".")
make run FILE=<path>.ts                 # npm run dev -- <file>: run TypeScript directly via tsx
node dist/<path>.js                     # run compiled output (no `start` script is defined)
make typecheck                          # npm run typecheck: type-check without emitting
make watch                              # npm run watch: recompile on change
make lint                               # biome check: lint + format check (apps/)
make format                             # biome check --write: apply fixes
make test                               # npm test: node --test (via tsx) on apps/*/tests/**/*.test.ts
make ci-install                         # npm ci: clean install from package-lock.json (never edits package.json)
make ci                                 # ci-install, typecheck, lint, test, build: the same checks CI runs
make clean                              # remove dist, outputs/, *.out, .DS_Store (excludes .git)
make serve                              # Knowledge Explorer: serve apps/explorer via tsx at the host and port in config/apps/explorer/server.yaml
```

Relative imports use explicit `.ts` extensions, for example `import { add } from "./math.ts";`. `rewriteRelativeImportExtensions` emits matching `.js` imports in `dist/`.

## Dotfiles

```sh
make link_dotfiles  # symlink each entry of $(DOTFILES_DIR)/.vscode into <repo root>/.vscode
```

- Entries are linked individually; existing files are preserved, real directories at a destination are skipped, and re-running is safe.
- The dotfiles repo must already be cloned at `DOTFILES_DIR` (default `_build/dotfiles`).
- Settings live in `config/runtime/runtime.env`: `PACKAGE_NAME` (project name used by `install_setup`), `GIT_USER`, `DOTFILES_REMOTE`, `DOTFILES_REPO`, `DOTFILES_DIR`, `BRANCH`.
- The repo root comes from `GIT_ROOT` (`git rev-parse --show-toplevel`), defined in the `Makefile`.

## CI and Review

```text
ci.yml             # every push and PR: make ci (read-only permissions)
claude.yml         # @claude mentions in issues, issue comments, PR comments, reviews
claude-review.yml  # automatic review via the official code-review plugin on PR open/update/ready (skips drafts); comments only
```

- Claude workflows need the repository secret `CLAUDE_CODE_OAUTH_TOKEN` (uses your Claude subscription; create it with `claude setup-token`) and the Claude GitHub App installed on the repo (`/install-github-app` in Claude Code). No `ANTHROPIC_API_KEY` is used.
- Only users with write access can trigger Claude; PRs from forks are skipped.
- Greptile is a GitHub App, not a workflow: install it on the repo; settings live in `.greptile/` (`config.json`, `rules.md`).
- AI review is advisory. Do not make it a required check.
- Dependabot (`.github/dependabot.yml`) opens weekly update PRs for npm and GitHub Actions. CI runs on them; the Claude review skips them because Dependabot PRs get no repository secrets.

## File Structure

```text
Makefile                               # setup, build, run, dotfile linking, cleanup; defines GIT_ROOT
tsconfig.json                          # compiler config; rootDir "." and output under dist/
package.json                           # ESM mode, dev dependencies, npm scripts
package-lock.json                      # locked dependency versions
apps/explorer/                         # Knowledge Explorer app (part of the root npm package)
  src/core/                            # nav model (NavConfig, Nav), shared types, Lucide icons
  src/ui/                              # Sidebar and Page renderers, Template helper, styles
  src/ui/templates/                    # HTML templates: page.html, sidebar.html
  src/services/                        # ExplorerServer (node:http server), ServerConfig, and the SidebarToggle class
  cli/                                 # main.ts (the entry point behind make serve) and client.ts (the browser entry)
  tests/                               # *.test.ts files run by make test
biome.json                             # Biome lint/format config; follows .gitignore, covers apps/
config/runtime/runtime.env             # project name and dotfiles settings read by the Makefile
config/apps/explorer/nav.yaml          # Knowledge Explorer sidebar entries (loaded by NavConfig)
config/apps/explorer/server.yaml       # Knowledge Explorer web server host and port (loaded by ServerConfig)
.env.template                          # local environment variables; copy to an untracked file, never commit secrets
docs/                                  # project documentation (.gitkeep while empty)
.agents/                               # reserved for agent configuration (currently empty)
.claude/rules/guidelines/              # modular conventions referenced by AGENTS.md
  styles/style_frontend.md             # frontend stack: Shadcn, NextJS, Tailwind CSS
  styles/style_css.md                  # CSS style: comments, custom properties, selector and rule order
  styles/style_typescript.md           # TypeScript style: vertically aligned attributes
  styles/style_typescript_comments.md  # TypeScript comment style: TSDoc summaries, tags, and usage examples
  styles/style_services.md             # services: HTTP status codes, reason phrases, and error handling
.nvmrc                                 # Node version used by CI (26)
.github/workflows/ci.yml               # CI: runs make ci on every push and pull request
.github/workflows/claude.yml           # Claude responds to @claude in issues, PRs, comments, reviews
.github/workflows/claude-review.yml    # automatic Claude review of non-draft PRs (advisory)
.greptile/                             # Greptile review settings (config.json) and rules (rules.md)
.github/dependabot.yml                 # weekly npm and GitHub Actions update PRs
.github/pull_request_template.md       # PR summary, test plan, checklist
.github/ISSUE_TEMPLATE/                # bug report and feature request templates
.vscode/                               # symlinks created by make link_dotfiles
README.md                              # overview and usage
AGENTS.md                              # rules for coding agents
```

Ignored by git (see `.gitignore`):

```text
node_modules/                        # local dependencies from make install
dist/                                # build output
outputs/                             # generated output; removed by make clean
_build/                              # local clones such as _build/dotfiles
logs/ /stores/ /experiments/ /data/  # local-only working directories
```
