import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { Nav, NavConfig } from "../../src/core/nav.ts";
import type { KnowledgeRepository } from "../../src/core/types.ts";
import { Page } from "../../src/ui/page.ts";
import { Sidebar } from "../../src/ui/sidebar.ts";
import { escapeHtml } from "../../src/ui/utils.ts";

const NAV_FILE = new URL(
    "../../../../config/apps/explorer/nav.yaml",
    import.meta.url,
);
const nav = new Nav(NavConfig.load(NAV_FILE).items);
const sidebar = new Sidebar(nav.items);

// biome-ignore format: vertical alignment
const local: KnowledgeRepository = {
    id:     "notes",
    name:   "My Notes",
    source: { kind: "local", path: "~/notes" },
};
// biome-ignore format: vertical alignment
const remote: KnowledgeRepository = {
    id:     "wiki",
    name:   "Team Wiki",
    source: { kind: "remote", provider: "git", url: "https://example.com/wiki.git" },
};

/** The opening `<a>` tag of the link to `route`. */
function linkTo(html: string, route: string): string {
    const tag = html.match(new RegExp(`<a [^>]*href="${route}"[^>]*>`));
    assert.ok(tag, `no link to ${route}`);
    return tag[0];
}

/** The opening `<a>` tags marked as the current page. */
function currentLinks(html: string): string[] {
    return html.match(/<a [^>]*aria-current="page"[^>]*>/g) ?? [];
}

describe("Sidebar.render", () => {
    it("wraps the links in a Primary nav landmark", () => {
        assert.match(
            sidebar.render("/explorer"),
            /<nav [^>]*aria-label="Primary"/,
        );
    });

    it("marks exactly one link as the current page", () => {
        const current = currentLinks(sidebar.render("/explorer"));
        assert.equal(current.length, 1);
        assert.match(current[0] ?? "", /href="\/explorer"/);
    });

    it("marks the section for a nested path, and nothing for an unknown one", () => {
        const nested = currentLinks(sidebar.render("/explorer/a/b"));
        assert.match(nested[0] ?? "", /href="\/explorer"/);
        assert.equal(currentLinks(sidebar.render("/nope")).length, 0);
    });

    it("renders one link per item, with its route, label, and title", () => {
        const html = sidebar.render("/");
        for (const { route, label } of nav.items) {
            const tag = linkTo(html, route);
            assert.ok(tag.includes(`aria-label="${escapeHtml(label)}"`), route);
            assert.ok(tag.includes(`title="${escapeHtml(label)}"`), route);
        }
        assert.equal(
            (html.match(/<a class="nav-link"/g) ?? []).length,
            nav.items.length,
        );
    });

    it("shows a local or remote badge only when a repository is given", () => {
        assert.match(
            new Sidebar(nav.items, local).render("/"),
            /data-source="local"/,
        );
        assert.match(
            new Sidebar(nav.items, remote).render("/"),
            /data-source="remote"/,
        );
        assert.doesNotMatch(sidebar.render("/"), /data-source=/);
    });

    it("escapes the repository name", () => {
        const html = new Sidebar(nav.items, {
            ...local,
            name: "<script>alert(1)</script>",
        }).render("/");
        assert.doesNotMatch(html, /<script>/);
        assert.match(html, /&lt;script&gt;/);
    });
});

describe("Page.render", () => {
    const home = nav.findActive("/");
    assert.ok(home);
    const html = new Page(nav.items).render(home);

    it("is a full document with the title, a main area, and the sidebar", () => {
        assert.match(html, /^<!DOCTYPE html>/);
        assert.match(html, /<title>Home · Knowledge Explorer<\/title>/);
        assert.match(html, /<main>[\s\S]*<h1>Home<\/h1>/);
        assert.match(html, /<nav [^>]*aria-label="Primary"/);
    });

    it("marks the page's own link as current", () => {
        const current = currentLinks(html);
        assert.equal(current.length, 1);
        assert.match(current[0] ?? "", /href="\/"/);
    });
});
