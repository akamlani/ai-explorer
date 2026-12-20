# Agent Instructions

This repository is a small TypeScript template. Keep changes focused and avoid adding framework or build-tool assumptions unless the user asks for them.

`README.md` is the source of truth for what exists and how to run it. This file holds only rules for agents; do not repeat README content here.

## Project Structure

See [File Structure](README.md#file-structure) for the canonical layout, including ignored and generated paths.

- Update the README first when adding, removing, or changing top-level project files, directories, or generated-output conventions.
- Follow `.gitignore`. Never commit ignored paths or describe them as tracked content.
- Define Knowledge Explorer sidebar entries only in `config/apps/explorer/nav.yaml` (see [File Structure](README.md#file-structure)). Never hardcode nav items in code or templates.
- Never commit real secrets or a populated env file. Add new variable names to `.env.template` without values.

## Modular Rules

Additional repository conventions live in `.claude/rules/guidelines/` (see [File Structure](README.md#file-structure)). Read and follow the relevant rule files before working in their area:

- For frontend work, read and follow `.claude/rules/guidelines/styles/style_frontend.md`.
- For CSS, read and follow `.claude/rules/guidelines/styles/style_css.md`.
- For TypeScript code, read and follow `.claude/rules/guidelines/styles/style_typescript.md`.
- For comments and docstrings on TypeScript code, read and follow `.claude/rules/guidelines/styles/style_typescript_comments.md`.
- For HTTP status codes, reason phrases, and error handling, read and follow `.claude/rules/guidelines/styles/style_services.md`.

## TypeScript Usage

Commands and setup are described in [Setup](README.md#setup) and [Usage](README.md#usage). Rules:

- Always install and use TypeScript locally through npm. Do not use global TypeScript installs or global `tsc` assumptions.
- Treat this template as native ESM. Keep `package.json` set to `"type": "module"` unless the user explicitly asks for CommonJS.
- Use explicit `.ts` extensions in relative TypeScript source imports, for example `import { add } from "./math.ts";`.
- Keep `allowImportingTsExtensions` and `rewriteRelativeImportExtensions` together so source can import `.ts` files while emitted JavaScript points at `.js` files.
- Use the local `tsx` dependency for direct TypeScript execution. Keep the `dev` npm script generic (`tsx`) and pass entrypoint files as arguments.
- Keep `tsconfig.json` `include`, `rootDir`, and `outDir` aligned with the README file structure. Keep `rootDir` as `.` unless the user explicitly asks to change the emitted `dist/` layout.
- Do not assume `npm start` exists.
- Do not hardcode a TypeScript entrypoint in package scripts or Makefile targets unless the user asks for a project-specific entrypoint. Use `make run FILE=...` for direct execution.
- Prefer the Makefile targets over raw npm or tool commands. Run `make help` to list them.
- Use `make install_tools` for developer tools (jq, `gh`); see [Setup](README.md#setup). Never call it from CI. `/install-github-app` is interactive and run by the repo owner inside Claude Code.

## Dotfiles

Behavior and configuration are described in [Dotfiles](README.md#dotfiles). Rules:

- Change dotfile settings in `config/runtime/runtime.env`, not in the Makefile.
- Never let `GIT_ROOT` or `DOTFILES_DIR` expand to an empty string in a target; paths built from them must stay anchored to the repository.
- Do not hand-edit or commit the generated `.vscode/` symlinks unless the user asks.

## CI and Review

Workflows and secrets are described in [CI and Review](README.md#ci-and-review). Rules:

- Run `make ci` before finishing a change.
- Workflows call Makefile targets, not raw `npm` or `tsc` commands. Never run `make install` in CI; use `make ci-install`.
- Keep workflow permissions least-privilege: CI stays read-only; only the Claude workflows may write.

## Cleanup

Use `make clean` for generated files (see [Usage](README.md#usage)). Keep `.git` excluded from any cleanup change.
