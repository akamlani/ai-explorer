# GitHub Workflows and AI Review — Design

Date: 2026-12-17
Status: Draft for approval

## Intent

`.github/` exists but is empty. The repository needs:

1. AI assistance on pull requests and issues: Claude responds when mentioned in issues, issue comments, PR comments, and PR review comments.
2. Automatic AI review on every PR from both Claude Code Review and Greptile.
3. CI that runs the Makefile targets (dependencies, typecheck, lint, tests, build) on every push and PR.

**Why:** keep the template green and reviewed on every change without manual steps, and use the Makefile as the single source of truth for workflows, consistent with `AGENTS.md` ("prefer the Makefile targets").

## Goals

- Every push (any branch) and every PR runs CI through `make` targets only. No raw `npm`/`tsc` commands are duplicated in YAML.
- Every PR opened, reopened, marked ready for review, or updated gets an automatic Claude review and a Greptile review.
- `@claude` in an issue, issue comment, PR review, or PR review comment gets a response from Claude.
- Workflows can be run identically on a laptop (`make ci` reproduces CI).

## Non-goals

- Releases, publishing, or deployment.
- Dependabot/Renovate, CodeQL, or other security scanning (can follow later).
- Branch protection rules (configured in GitHub settings, not in the repo). Recommended afterwards, see Follow-ups.
- Running `make link_dotfiles` in CI (depends on a local-only clone; `.vscode/` is local).

## Anti-goals (failure even if it "works")

- CI or AI workflows mutating `package.json` (for example by running `make install`, which runs `npm init` and `npm pkg set`).
- CI jobs holding write permissions, or secrets reachable from fork PRs.
- AI reviews blocking merges or failing CI. They are advisory.
- Workflow YAML that duplicates logic living in the Makefile.

## Constraints

- Native ESM, local TypeScript (`typescript@^7`), `tsx`; no global installs (`AGENTS.md`).
- `README.md` is updated first for any new top-level files or directories; `AGENTS.md` only references README sections and holds rules.
- `.gitignore` is respected; nothing ignored is committed.
- `GIT_ROOT` in the Makefile uses `git rev-parse --show-toplevel`; `actions/checkout` provides a git repo, so this resolves in CI.
- The Makefile `include`s `config/runtime/runtime.env`; that file is committed, so CI can read it.

## Approaches considered

| Approach | Trade-off |
|---|---|
| **A. One workflow per concern** (picked) | Each file has only its own triggers and least-privilege permissions; CI stays read-only; failures are easy to locate. More files. |
| B. Single workflow, all triggers, `if:` per job | Fewer files, but one shared permission block, comment events spawn no-op CI runs, mixed logs. |
| C. A plus a composite setup action in `.github/actions/` | Removes duplicated setup, but only CI needs Node today, so it is indirection without payoff. Revisit if a second Node workflow appears. |

**Picked: A**, chosen by the user.

## Design

### Files to add

```text
.github/
  workflows/
    ci.yml                   # make targets on push and PR
    claude.yml               # @claude mentions on issues, comments, reviews
    claude-review.yml        # automatic Claude review on PR open/update
  pull_request_template.md   # summary, test plan, checklist
  ISSUE_TEMPLATE/
    bug_report.md
    feature_request.md
    config.yml               # blank issues allowed
.greptile/
  config.json                # Greptile review settings
  rules.md                   # repo conventions for the reviewer (points to AGENTS.md rules)
.nvmrc                       # Node 26
biome.json                   # lint/format config
tests/                       # test files (*.test.ts)
```

### Makefile changes

New targets, added to `.PHONY` and `make help`:

| Target | Command | Notes |
|---|---|---|
| `ci-install` | `npm ci` | CI-safe dependency install; never mutates `package.json`. |
| `lint` | `npx --no-install biome check .` | Fails on lint or format violations. |
| `format` | `npx --no-install biome check --write .` | Local fix-up; not run in CI. |
| `test` | `npm test` | `package.json` `test` script becomes `node --import tsx --test "tests/**/*.test.ts"`. |
| `ci` | `ci-install typecheck lint test build` | One entry point; CI and laptops run the same thing. |

`make install` additionally installs `@biomejs/biome` as a dev dependency and sets the `test` script with `npm pkg set`, so a fresh template still bootstraps with one command.

The `link_dotfiles` target is also added to `.PHONY` and `make help` (existing gap).

### `ci.yml`

- Triggers: `push` (all branches), `pull_request`.
- Permissions: `contents: read`.
- Concurrency: one run per ref; a new push cancels the in-progress run.
- Steps: `actions/checkout`, `actions/setup-node` with `node-version-file: .nvmrc` and npm cache, then `make ci`.
- Ubuntu runner only.

### `claude.yml` (mentions)

- Triggers: `issue_comment` (created), `pull_request_review_comment` (created), `pull_request_review` (submitted), `issues` (opened, assigned).
- Job runs only when the body/title contains `@claude` (job-level `if:` so unrelated events cost nothing).
- Uses `anthropics/claude-code-action@v1` with `anthropic_api_key: ${{ secrets.ANTHROPIC_API_KEY }}` (the OAuth token secret `CLAUDE_CODE_OAUTH_TOKEN` is the documented alternative).
- Permissions: `contents: write`, `pull-requests: write`, `issues: write`, `id-token: write`, `actions: read`. Claude may push commits to a `claude/` branch when asked (action default).
- Fork PRs are skipped (action default `allow_fork_prs: false`); only users with write access can trigger it (action default).

### `claude-review.yml` (automatic review)

- Triggers: `pull_request` types `opened`, `synchronize`, `reopened`, `ready_for_review`. Draft PRs are skipped.
- Same action and secret, with a `prompt` asking for a review of the diff against `AGENTS.md` and the README conventions, posting inline comments and one summary comment (sticky comment on, so updates edit the same comment).
- Permissions: `contents: read`, `pull-requests: write`, `issues: write`, `id-token: write`. Review only; it does not push commits.
- Advisory: never a required check.

### Greptile

- Installed as the Greptile GitHub App on the repository (one-time, done by the repo owner in the Greptile dashboard; not a workflow).
- `.greptile/config.json`: auto-review on PR open and push; ignore `dist/**`, `node_modules/**`, `_build/**`, `package-lock.json`; summary section included and collapsible; `instructions` describe the repo as a native-ESM TypeScript template driven by the Makefile.
- `.greptile/rules.md`: short pointer to `AGENTS.md` rules (local TypeScript, `.ts` import extensions, README-first, no secrets), without duplicating them.

### Templates

- PR template: Summary, Test plan (`make ci` output), checklist (README updated if structure changed, no secrets, `.gitignore` respected).
- Issue templates: bug report (steps, expected, actual, `make info` output) and feature request (problem, proposal).

### Documentation updates

- `README.md`: add `make ci`, `make lint`, `make format`, `make test` to Usage; add `.github/`, `.greptile/`, `.nvmrc`, `biome.json`, `tests/` to File Structure; add a short "CI and Review" section listing the workflows, the required secret, and the Greptile app install.
- `AGENTS.md`: rules only, referencing README sections: run `make ci` before finishing a change; never run `make install` in CI; workflows call Makefile targets rather than raw commands; workflow permissions stay least-privilege.

## Setup the repo owner must do (outside the repo)

1. Add repository secret `ANTHROPIC_API_KEY` (or `CLAUDE_CODE_OAUTH_TOKEN`).
2. Install the Claude GitHub App on the repository (the `/install-github-app` command in Claude Code does this).
3. Install the Greptile GitHub App for the repository.

## Calls made during design review

- **Both Claude auth inputs are wired.** Workflows pass `anthropic_api_key` and `claude_code_oauth_token`; the owner sets whichever secret they have.
- **Biome respects `.gitignore`.** `biome.json` sets `vcs.enabled` and `vcs.useIgnoreFile`, so `_build/` (the dotfiles clone), `dist/`, and `node_modules/` are never linted.
- **Duplicate CI runs on PR branches are accepted.** "Every push or PR" means a push to a PR branch runs CI twice (push and pull_request). Concurrency groups keep this cheap; narrowing `push` to `main` is a one-line change if it becomes noise.

## Left to the builder

- Exact Biome rule set (start from `recommended`; match existing code style so `make lint` passes on the current `examples/`).
- At least one real test (for example `tests/sample/math.test.ts` covering `examples/sample/math.ts`) so `make test` is meaningful.
- Pinning actions to major versions (`@v4`, `@v1`) vs commit SHAs. Default to major versions.
- Wording of templates and the review prompt.
- Whether `tsconfig.json` `include` should cover `tests/**/*.ts` for typecheck (recommended: yes, without emitting tests to `dist/` if avoidable).

## Follow-ups (not in this change)

- Branch protection on `main` requiring the `ci` check.
- Dependabot for npm and GitHub Actions.
