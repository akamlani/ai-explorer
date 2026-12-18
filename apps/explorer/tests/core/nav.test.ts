import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { iconSvg } from "../../src/core/icons.ts";
import { Nav, NavConfig } from "../../src/core/nav.ts";

const NAV_FILE = new URL(
    "../../../../config/apps/explorer/nav.yaml",
    import.meta.url,
);
const nav = new Nav(NavConfig.load(NAV_FILE).items);

describe("nav items", () => {
    it("have unique ids and routes, text fields, and a resolvable icon", () => {
        const ids = nav.items.map((item) => item.id);
        const routes = nav.items.map((item) => item.route);
        assert.equal(new Set(ids).size, ids.length, "duplicate id");
        assert.equal(new Set(routes).size, routes.length, "duplicate route");
        for (const item of nav.items) {
            assert.ok(item.label.trim(), `${item.id}: empty label`);
            assert.ok(item.description.trim(), `${item.id}: empty description`);
            assert.match(iconSvg(item.icon), /<svg/, `${item.id}: icon`);
        }
    });

    it("keep each group to at most 7 items, with only Settings in the footer", () => {
        for (const [group, items] of nav.groups()) {
            assert.ok(items.length <= 7, `${group} has ${items.length} items`);
        }
        const footer = nav.groups().get("footer") ?? [];
        assert.deepEqual(
            footer.map((item) => item.label),
            ["Settings"],
        );
    });
});

describe("Nav.findActive", () => {
    it("matches nested paths, the root, and nothing else", () => {
        assert.equal(nav.findActive("/explorer/a/b")?.label, "Explorer");
        assert.equal(nav.findActive("/")?.label, "Home");
        assert.equal(nav.findActive("/nope"), undefined);
    });

    it("does not match a route that is only a string prefix", () => {
        assert.equal(nav.findActive("/explorerx"), undefined);
    });
});

describe("Nav.groups", () => {
    it("preserves item order within each group", () => {
        for (const [group, items] of nav.groups()) {
            const expected = nav.items.filter((item) => item.group === group);
            assert.deepEqual(items, expected);
        }
    });
});

describe("NavConfig.parse", () => {
    it("rejects an empty or missing nav list", () => {
        assert.throws(() => NavConfig.parse("nav: []"), /non-empty "nav" list/);
        assert.throws(
            () => NavConfig.parse("other: 1"),
            /non-empty "nav" list/,
        );
    });

    it("names the entry and field of a malformed entry", () => {
        assert.throws(
            () => NavConfig.parse("nav:\n  - id: a"),
            /entry 1: "label" must be a non-empty string/,
        );
        const badGroup =
            "nav:\n  - {id: a, label: A, route: /a, icon: House, group: nope, description: d}";
        assert.throws(
            () => NavConfig.parse(badGroup),
            /entry 1: "group" must be one of/,
        );
    });
});

describe("iconSvg", () => {
    it("throws on an unknown icon name", () => {
        assert.throws(() => iconSvg("NotAnIcon"), /unknown icon/);
    });
});
