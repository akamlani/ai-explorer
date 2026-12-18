# GitHub Workflows and AI Review Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add CI that runs Makefile targets on every push and PR, plus Claude (mentions and automatic review) and Greptile review, in the smallest working increments.

**Architecture:** One workflow per concern under `.github/workflows/`. CI only calls `make ci`; the Makefile is the single source of truth. Tasks run easiest first, each leaves `make ci` green and is one PR-sized commit. README is updated first in each task, per `AGENTS.md`.

**Tech Stack:** GitHub Actions, GNU make, Node 26, TypeScript 7, `tsx`, Node built-in test runner, Biome, `anthropics/claude-code-action@v1`, Greptile GitHub App.

**Spec:** `docs/github_workflows/2026-12-17-github-workflows-design.md`

## Global Constraints

- Workflows call `make` targets only; no duplicated `npm`/`tsc` commands in YAML.
- CI uses `npm ci`; never run `make install` (it runs `npm init` and `npm pkg set`) in CI.
- CI permissions are `contents: read` only. Only the Claude workflows get write permissions.
- AI reviews are advisory, never required checks; PRs from forks are skipped.
- Node version comes from `.nvmrc` (`26`). Actions pinned to major versions (`@v4`, `@v1`).
- Update `README.md` first for new top-level files; `AGENTS.md` holds rules only and links to README sections.
- Respect `.gitignore`. Never commit secrets or the `.vscode/` symlinks.
- Secrets: `ANTHROPIC_API_KEY` or `CLAUDE_CODE_OAUTH_TOKEN` (both wired, owner sets one).

## Review Focus

- Fork PR opens: CI must run without secrets; Claude workflows must skip, not fail.
- Draft PR: automatic Claude review is skipped until ready for review.
- Missing Claude secret: the workflow fails with a clear message and does not break CI.
- `make ci` run locally from a path containing spaces (this repo lives under one) works.
- Lint must not touch `_build/` (cloned dotfiles) or `dist/`.
- A push to a PR branch triggers CI twice; concurrency cancels the older run.

---

## Task 1: Minimal CI (`ci-install`, `ci`, `.nvmrc`, `ci.yml`)

**Files:**
- Modify: `Makefile`, `README.md`
- Create: `.nvmrc`, `.github/workflows/ci.yml`

**Interfaces:**
- Produces: `make ci-install` (runs `npm ci`), `make ci` (prerequisites `ci-install typecheck build`). Later tasks append prerequisites to `ci`.

- [ ] **Step 1: Update `README.md` first.** Usage block: add `make ci-install` and `make ci` lines (comments: `npm ci, never edits package.json`; `ci-install, typecheck, build as run in CI`). File Structure: add `.nvmrc` (Node 26) and `.github/workflows/ci.yml`.
- [ ] **Step 2: Create `.nvmrc`** containing exactly `26`.
- [ ] **Step 3: In `Makefile`**, add `ci-install ci` to `.PHONY` and `help`, and define:
  `ci-install:` → `$(NPM) ci`; `ci: ci-install typecheck build` (prerequisite order matters). Also add the missing `make link_dotfiles` line to `help`.
- [ ] **Step 4: Verify locally.** Run `make ci`. Expected: exits 0, `dist/` rebuilt, `package.json` unchanged (`git diff --stat package.json` empty).
- [ ] **Step 5: Create `.github/workflows/ci.yml`.** Name `CI`; triggers `push` (all branches) and `pull_request`; `permissions: contents: read`; `concurrency` group `ci-${{ github.workflow }}-${{ github.ref }}` with `cancel-in-progress: true`; one job `ci` on `ubuntu-latest` with steps `actions/checkout@v4`, `actions/setup-node@v4` (`node-version-file: .nvmrc`, `cache: npm`), then `run: make ci`.
- [ ] **Step 6: Verify.** `make ci` green locally, and the workflow parses: `python3 -c "import yaml; yaml.safe_load(open('.github/workflows/ci.yml'))"`. Expected: no error.
- [ ] **Step 7: Commit** `.nvmrc`, `.github/workflows/ci.yml`, `Makefile`, `README.md` (`git add` by path), message `Add CI workflow running make ci`. Push the branch, open a PR, and confirm the `CI` check passes on GitHub.

## Task 2: Real tests (`test` target)

**Files:**
- Create: `tests/sample/math.test.ts`
- Modify: `package.json` (via `npm pkg set`), `Makefile`, `tsconfig.json`, `README.md`

**Interfaces:**
- Consumes: `add(a: number, b: number): number`, `subtract(a: number, b: number): number` from `examples/sample/math.ts`.
- Produces: `make test`; `ci` gains `test` as a prerequisite.

- [ ] **Step 1: Update `README.md` first:** Usage gets `make test` (comment: `node --test via tsx`); File Structure gets `tests/`.
- [ ] **Step 2: Write the failing test** `tests/sample/math.test.ts` using `node:test` and `node:assert/strict`, importing from `../../examples/sample/math.ts`: `add(2, 3) === 5`, `add(-1, 1) === 0`, `subtract(5, 2) === 3`.
- [ ] **Step 3: Run it to see it fail for the right reason.** `node --import tsx --test "tests/**/*.test.ts"` before the script exists: verify it executes and fails only if an assertion is wrong (temporarily flip one expected value, confirm FAIL, restore).
- [ ] **Step 4: Set the script:** `npm pkg set scripts.test='node --import tsx --test "tests/**/*.test.ts"'`. Add `tests/**/*.ts` to `tsconfig.json` `include` so `make typecheck` covers tests (builder may accept `dist/tests/` output; keep `rootDir` as `.`).
- [ ] **Step 5: In `Makefile`:** add `test` to `.PHONY`/`help` (`test: $(NPM) test`) and change `ci` to `ci-install typecheck test build`. Also add the `test` script line to `make install`.
- [ ] **Step 6: Verify.** `make test` passes (3 tests); `make ci` exits 0.
- [ ] **Step 7: Commit** `tests/`, `package.json`, `tsconfig.json`, `Makefile`, `README.md`; message `Add node test runner and make test`.

## Task 3: Lint with Biome (`lint`, `format`)

**Files:**
- Create: `biome.json`
- Modify: `package.json` / `package-lock.json` (dev dependency), `Makefile`, `README.md`

**Interfaces:**
- Produces: `make lint` (`$(NPX) biome check .`), `make format` (`$(NPX) biome check --write .`); `ci` becomes `ci-install typecheck lint test build`.

- [ ] **Step 1: Update `README.md` first:** Usage gets `make lint`, `make format`; File Structure gets `biome.json`.
- [ ] **Step 2: Install:** `npm install --save-dev --save-exact @biomejs/biome`.
- [ ] **Step 3: Create `biome.json`:** `vcs` enabled with `clientKind: "git"` and `useIgnoreFile: true` (so `_build/`, `dist/`, `node_modules/` are skipped); `linter` on with `recommended`; match the existing 4-space indent so `examples/` passes untouched.
- [ ] **Step 4: Add `lint`/`format` to the Makefile** (`.PHONY`, `help`, recipes) and `lint` to `ci` after `typecheck`. Add the Biome install line to `make install`.
- [ ] **Step 5: Verify.** `make lint` exits 0 on the current tree; introduce an unused variable in a scratch file under `tests/`, confirm `make lint` fails, then delete it. Confirm `make lint` ignores `_build/` (no output about it).
- [ ] **Step 6: Run `make ci`; expected exit 0.** Commit `biome.json`, `package.json`, `package-lock.json`, `Makefile`, `README.md`; message `Add Biome lint and make lint/format`.

## Task 4: PR and issue templates

**Files:**
- Create: `.github/pull_request_template.md`, `.github/ISSUE_TEMPLATE/bug_report.md`, `.github/ISSUE_TEMPLATE/feature_request.md`, `.github/ISSUE_TEMPLATE/config.yml`
- Modify: `README.md`

- [ ] **Step 1: Update `README.md` first:** File Structure lists the `.github/` templates.
- [ ] **Step 2: PR template** with headings Summary, Test plan (asks for `make ci` result), and a checklist (README updated if structure changed, no secrets, `.gitignore` respected).
- [ ] **Step 3: Issue templates:** bug (steps, expected, actual, `make info` output), feature (problem, proposal). `config.yml` sets `blank_issues_enabled: true`.
- [ ] **Step 4: Verify.** Open a throwaway PR and confirm the template pre-fills (or check file paths against GitHub's documented locations). Commit; message `Add PR and issue templates`.

## Task 5: Claude mentions (`claude.yml`)

**Files:**
- Create: `.github/workflows/claude.yml`
- Modify: `README.md`

**Interfaces:**
- Consumes: repo secret `ANTHROPIC_API_KEY` or `CLAUDE_CODE_OAUTH_TOKEN`; Claude GitHub App installed.

- [ ] **Step 1: Update `README.md` first:** add a "CI and Review" section naming the workflows, required secret, and app installs; add the file to File Structure.
- [ ] **Step 2: Create `claude.yml`:** triggers `issue_comment` (created), `pull_request_review_comment` (created), `pull_request_review` (submitted), `issues` (opened, assigned). Job-level `if:` requires `contains(..., '@claude')` on the comment, review, or issue body/title. Permissions: `contents: write`, `pull-requests: write`, `issues: write`, `id-token: write`, `actions: read`. Step: `actions/checkout@v4` (`fetch-depth: 1`), then `anthropics/claude-code-action@v1` with both `anthropic_api_key` and `claude_code_oauth_token` inputs from secrets. Do not set `allow_fork_prs`.
- [ ] **Step 3: Verify.** Add the secret, install the app, comment `@claude summarize this repo` on a test issue; expected: a Claude reply within a few minutes. A comment without `@claude` must start no job.
- [ ] **Step 4: Commit** `claude.yml`, `README.md`; message `Add Claude mention workflow`.

## Task 6: Automatic Claude review (`claude-review.yml`)

**Files:**
- Create: `.github/workflows/claude-review.yml`
- Modify: `README.md`

- [ ] **Step 1: Update `README.md` first:** File Structure and "CI and Review" entry.
- [ ] **Step 2: Create `claude-review.yml`:** trigger `pull_request` types `opened`, `synchronize`, `reopened`, `ready_for_review`; job `if: github.event.pull_request.draft == false`; permissions `contents: read`, `pull-requests: write`, `issues: write`, `id-token: write`. Same action and secrets; `use_sticky_comment: "true"`; a `prompt` asking for a review of the PR diff against `AGENTS.md` and README conventions, with inline comments for specific issues and one summary comment; no commits.
- [ ] **Step 3: Verify.** Open a PR with a small deliberate issue; expected: one sticky Claude summary that updates on the next push. Mark a PR as draft; expected: no run. Open a PR from a fork if available; expected: skipped, not failed.
- [ ] **Step 4: Commit** `claude-review.yml`, `README.md`; message `Add automatic Claude PR review`.

## Task 7: Greptile configuration

**Files:**
- Create: `.greptile/config.json`, `.greptile/rules.md`
- Modify: `README.md`

- [ ] **Step 1: Update `README.md` first:** File Structure lists `.greptile/`; "CI and Review" notes the Greptile GitHub App must be installed.
- [ ] **Step 2: Create `.greptile/config.json`:** `autoReview: ["open", "push"]`; `ignorePatterns` of `dist/**`, `node_modules/**`, `_build/**`, `package-lock.json` (newline-separated string); `summarySection` included and collapsible; `instructions` stating this is a native-ESM TypeScript template driven by the Makefile.
- [ ] **Step 3: Create `.greptile/rules.md`:** a short list pointing to `AGENTS.md` (local TypeScript only, `.ts` import extensions, README-first, no secrets); do not copy the rules.
- [ ] **Step 4: Verify.** Install the Greptile app on the repo; on the next PR expect a Greptile summary, with no comments about `dist/` or lockfile noise. Commit; message `Add Greptile review configuration`.

## Task 8: Agent rules

**Files:**
- Modify: `AGENTS.md`

- [ ] **Step 1:** Add rules only, each linking to README sections: run `make ci` before finishing a change; CI must call Makefile targets and never `make install`; keep workflow permissions least-privilege (read-only CI); never commit secrets or edit generated files.
- [ ] **Step 2: Verify.** `AGENTS.md` repeats nothing from the README beyond links. Commit; message `Add CI rules to AGENTS.md`.

---

## Self-Review

- **Spec coverage:** `ci.yml` (T1), Makefile targets `ci-install`/`lint`/`format`/`test`/`ci` (T1-T3), `.nvmrc` (T1), `biome.json` (T3), `tests/` (T2), templates (T4), `claude.yml` (T5), `claude-review.yml` (T6), Greptile (T7), README/AGENTS updates (each task + T8). `link_dotfiles` in `help` is in T1. `.PHONY` already includes it.
- **Deviation from spec:** the spec's "Calls made" put `make install` bootstrapping in one place; here the Biome and test-script lines are added to `make install` in T2/T3 so each task stays self-contained.
- **Type consistency:** target names `ci-install`, `ci`, `test`, `lint`, `format` are used identically throughout; `ci` prerequisites grow in order `ci-install typecheck build` → `... test ...` → `... lint test ...`.
- **Setup outside the repo (owner):** secret (before T5), Claude app (before T5), Greptile app (before T7). Not automated.
