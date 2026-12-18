# Makefile for setting up environment
#################### Read Environment
RUNTIME_FILE := ./config/runtime/runtime.env
include $(RUNTIME_FILE)

#################### Makefile Configuration
GIT_ROOT ?= $(shell git rev-parse --show-toplevel)
PROJECT_DIR ?= $(GIT_ROOT)

# e.g., Darwin for MacOS
PLATFORM_TYPE = $(shell uname)
# dynamically detect shell type as bash or zsh
ifeq ($(shell basename $(SHELL)), zsh)
        SHELL := zsh
		SHELL_CONFIG := $(HOME)/.zshrc
else
        SHELL := bash
		SHELL_CONFIG := $(HOME)/.bashrc
endif


#################### Makefile Context
.PHONY: help install info build run typecheck watch clean test lint format ci-install ci

NPM := npm
NPX := npx --no-install
TSC := $(NPX) tsc

help:
	@echo "Available targets:"
	@printf "  %-31s %s\n" "make install" "Initialize npm, install local TypeScript tooling, and add npm scripts"
	@printf "  %-31s %s\n" "make info" "Show Node, npm, and local TypeScript versions"
	@printf "  %-31s %s\n" "make build" "Compile TypeScript using npm run build"
	@printf "  %-31s %s\n" "make run FILE=path/to/file.ts" "Execute any TypeScript file directly using npm run dev"
	@printf "  %-31s %s\n" "make typecheck" "Type-check TypeScript without emitting files"
	@printf "  %-31s %s\n" "make watch" "Run TypeScript in watch mode"
	@printf "  %-31s %s\n" "make test" "Run tests with the Node test runner via tsx"
	@printf "  %-31s %s\n" "make lint" "Lint and format-check TypeScript with Biome"
	@printf "  %-31s %s\n" "make format" "Apply Biome lint fixes and formatting"
	@printf "  %-31s %s\n" "make ci-install" "Clean install from package-lock.json (npm ci)"
	@printf "  %-31s %s\n" "make ci" "Run the CI checks: ci-install, typecheck, lint, test, build"
	@printf "  %-31s %s\n" "make install_tools" "Install jq and GitHub CLI (any common package manager); Claude GitHub App steps"
	@printf "  %-31s %s\n" "make link_dotfiles" "Symlink .vscode entries from the dotfiles clone"
	@printf "  %-31s %s\n" "make clean" "Remove generated files and folders"

install:
	$(NPM) init -y
	$(NPM) install --save-dev typescript tsx @types/node @biomejs/biome
	$(NPM) pkg set type="module"
	$(NPM) pkg set scripts.build="tsc"
	$(NPM) pkg set scripts.dev="tsx"
	$(NPM) pkg set scripts.typecheck="tsc --noEmit"
	$(NPM) pkg set scripts.watch="tsc --watch"
	$(NPM) pkg set scripts.test='node --import tsx --test "tests/**/*.test.ts"'

info:
	node --version
	$(NPM) --version
	$(TSC) --version

build:
	$(NPM) run build

#################### Project Setup
.PHONY: install_setup install_tools link_dotfiles

install_setup:
	@echo "Installing Setup for $(PACKAGE_NAME)..."
	mkdir -p .$(PACKAGE_NAME)/.memory
	mkdir -p _build config data docs tests
	mkdir -p .agents .claude
	touch .env.template
	touch docs/.gitkeep

# Developer tools: jq, GitHub CLI, then Claude GitHub App guidance.
# Idempotent: tools already on PATH are skipped. Not used in CI.
# Missing tools are installed with the first supported package manager found
# (brew, apt-get, dnf, yum, pacman, zypper, apk, winget, choco, scoop);
# override with PKG_INSTALL, for example: make install_tools PKG_INSTALL="sudo apt-get install -y"
PKG_INSTALL ?=
install_tools:
	@set -e; \
	pm="$(PKG_INSTALL)"; \
	if [ -z "$$pm" ]; then \
		sudo=""; [ "$$(id -u)" -eq 0 ] || ! command -v sudo >/dev/null 2>&1 || sudo="sudo "; \
		if command -v brew >/dev/null 2>&1; then pm="brew install"; \
		elif command -v apt-get >/dev/null 2>&1; then pm="$${sudo}apt-get install -y"; \
		elif command -v dnf >/dev/null 2>&1; then pm="$${sudo}dnf install -y"; \
		elif command -v yum >/dev/null 2>&1; then pm="$${sudo}yum install -y"; \
		elif command -v pacman >/dev/null 2>&1; then pm="$${sudo}pacman -S --noconfirm"; \
		elif command -v zypper >/dev/null 2>&1; then pm="$${sudo}zypper install -y"; \
		elif command -v apk >/dev/null 2>&1; then pm="$${sudo}apk add"; \
		elif command -v winget >/dev/null 2>&1; then pm="winget install --id"; \
		elif command -v choco >/dev/null 2>&1; then pm="choco install -y"; \
		elif command -v scoop >/dev/null 2>&1; then pm="scoop install"; \
		fi; \
	fi; \
	for tool in jq gh; do \
		if command -v $$tool >/dev/null 2>&1; then echo "$$tool: already installed"; continue; fi; \
		pkg=$$tool; \
		case "$$pm" in "winget install --id") [ "$$tool" = jq ] && pkg=jqlang.jq || pkg=GitHub.cli;; esac; \
		[ -n "$$pm" ] || { echo "$$tool: missing and no supported package manager found; install it manually or set PKG_INSTALL"; exit 1; }; \
		echo "$$tool: installing with: $$pm $$pkg"; \
		$$pm $$pkg; \
	done
	@command -v claude >/dev/null 2>&1 || { echo "Claude Code CLI not found; install it from https://claude.com/claude-code"; exit 1; }
	@gh auth status >/dev/null 2>&1 && echo "gh: authenticated" || echo "gh: not authenticated; run: gh auth login"
	@echo "Claude GitHub App: run /install-github-app inside Claude Code (interactive; installs the app and sets CLAUDE_CODE_OAUTH_TOKEN)"

# links dotfiles contents individually so any existing entries are preserved
link_dotfiles:
	@echo "Linking Dotfiles..."
	@for dir in .vscode; do \
		mkdir -p "$(GIT_ROOT)/$$dir"; \
		find "$(GIT_ROOT)/$(DOTFILES_DIR)/$$dir" -maxdepth 1 -mindepth 1 | \
		while IFS= read -r src; do \
			dest="$(GIT_ROOT)/$$dir/$$(basename "$$src")"; \
			{ [ -d "$$dest" ] && ! [ -L "$$dest" ]; } || ln -sfn "$$src" "$$dest"; \
		done; \
	done


#################### TSC Specific
run:
ifndef FILE
	$(error Set FILE to the TypeScript file to run, for example: make run FILE=examples/sample/index.ts)
endif
	# FILE is intentionally user-provided so this template does not hardcode an entrypoint.
	$(NPM) run dev -- $(FILE)

typecheck:
	$(NPM) run typecheck

#################### CI
# CI-safe install: never edits package.json (unlike `make install`)
ci-install:
	$(NPM) ci

# Same checks CI runs, always in order (safe under make -j: npm ci replaces node_modules)
ci:
	$(MAKE) ci-install
	$(MAKE) typecheck
	$(MAKE) lint
	$(MAKE) test
	$(MAKE) build

watch:
	$(NPM) run watch

test:
	$(NPM) test

lint:
	$(NPX) biome check --error-on-warnings .

format:
	$(NPX) biome check --write .

clean:
	rm -rf dist
	find . -not -path './.git/*' -type d -name "outputs" -exec rm -rf {} +
	find . -not -path './.git/*' -name "*.out" -delete
	find . -not -path './.git/*' -name ".DS_Store" -delete
