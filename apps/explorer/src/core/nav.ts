import { readFileSync } from "node:fs";
import { parse } from "yaml";
import { NAV_GROUP_IDS, type NavGroupId, type NavItem } from "./types.ts";

/**
 * Sidebar configuration read from YAML (a top-level `nav:` list).
 *
 * The caller chooses the file. An invalid entry throws an Error that names the
 * entry and the field.
 *
 * @example
 * const { items } = NavConfig.load(new URL("nav.yaml", base));
 * items.map((item) => item.route)   // ["/", "/repositories", "/explorer", …]
 */
export class NavConfig {
    private constructor(readonly items: readonly NavItem[]) {}

    /**
     * Read and validate a YAML file.
     *
     * @param file - Path or `file:` URL of the YAML file.
     * @throws Error when the file is missing, or its content is invalid (see `parse`).
     *
     * @example
     * NavConfig.load("config/apps/explorer/nav.yaml").items.length   // 11
     */
    static load(file: string | URL): NavConfig {
        return NavConfig.parse(readFileSync(file, "utf8"));
    }

    /**
     * Validate YAML text and turn each entry into a `NavItem`.
     *
     * @param text - YAML with a non-empty top-level `nav:` list.
     * @throws Error when the YAML is invalid, the list is empty, or an entry has
     *   a missing or wrong field.
     *
     * @example
     * NavConfig.parse("nav: []")
     * // Error: nav config: expected a non-empty "nav" list
     * NavConfig.parse("nav:\n  - { id: home, label: Home, route: /, icon: House, group: menu, description: Overview }")
     * // Error: nav config: entry 1: "group" must be one of explore, organize, analyze, footer
     */
    static parse(text: string): NavConfig {
        const entries = (parse(text) as { nav?: unknown } | null)?.nav;
        if (!Array.isArray(entries) || entries.length === 0) {
            throw new Error('nav config: expected a non-empty "nav" list');
        }
        return new NavConfig(entries.map(NavConfig.transform));
    }

    /** Validate one raw YAML entry and turn it into a `NavItem`. */
    private static transform(
        entry: Record<string, unknown> | null,
        index: number,
    ): NavItem {
        const fail = (field: string, rule: string): never => {
            throw new Error(
                `nav config: entry ${index + 1}: "${field}" ${rule}`,
            );
        };
        const text = (field: string): string => {
            const value = entry?.[field];
            return typeof value === "string" && value.trim()
                ? value
                : fail(field, "must be a non-empty string");
        };
        const group = NAV_GROUP_IDS.find((id) => id === entry?.group);
        return {
            id: text("id"),
            label: text("label"),
            route: text("route"),
            icon: text("icon"),
            group:
                group ??
                fail("group", `must be one of ${NAV_GROUP_IDS.join(", ")}`),
            description: text("description"),
        };
    }
}

/**
 * The sidebar's navigation model: items by group, and the active item for a path.
 *
 * @example
 * const nav = new Nav(NavConfig.load(file).items);
 * nav.groups().get("analyze")?.map((item) => item.label)   // ["Drift Monitoring", "Gap Analysis"]
 * nav.findActive("/explorer/notes")?.label                 // "Explorer"
 */
export class Nav {
    /**
     * Create the model from nav entries.
     *
     * @param items - Nav entries, usually `NavConfig.load(file).items`.
     */
    constructor(readonly items: readonly NavItem[]) {}

    /**
     * Group the items by their `group`, keeping the order of `items` within and across groups.
     *
     * @example
     * [...nav.groups().keys()]   // ["explore", "organize", "analyze", "footer"]
     */
    groups(): Map<NavGroupId, NavItem[]> {
        const groups = new Map<NavGroupId, NavItem[]>();
        for (const item of this.items) {
            groups.set(item.group, [...(groups.get(item.group) ?? []), item]);
        }
        return groups;
    }

    /**
     * Find the item for a request path.
     *
     * A route matches exactly or as a parent prefix, so nested paths resolve to
     * their section. The longest match wins, and `/` matches only `/`.
     *
     * @param path - Request path, such as `/explorer/notes/2026`.
     * @returns The matching item, or `undefined` when no route matches.
     *
     * @example
     * nav.findActive("/explorer/notes/2026")?.label   // "Explorer"
     * nav.findActive("/explorerx")                    // undefined
     * nav.findActive("/")?.label                      // "Home"
     */
    findActive(path: string): NavItem | undefined {
        return this.items
            .filter(
                ({ route }) =>
                    path === route ||
                    (route !== "/" && path.startsWith(`${route}/`)),
            )
            .reduce<NavItem | undefined>(
                (best, item) =>
                    !best || item.route.length > best.route.length
                        ? item
                        : best,
                undefined,
            );
    }
}
