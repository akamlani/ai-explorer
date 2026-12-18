import { readFileSync } from "node:fs";
import { parse } from "yaml";
import { NAV_GROUP_IDS, type NavGroupId, type NavItem } from "./types.ts";

/**
 * Sidebar configuration read from YAML (a top-level `nav:` list).
 * The caller chooses the file; invalid entries throw an Error naming the entry and field.
 *
 *   NavConfig.load(fileOrUrl).items   // from a file
 *   NavConfig.parse(yamlText).items   // from text, e.g. in tests
 */
export class NavConfig {
    private constructor(readonly items: readonly NavItem[]) {}

    static load(file: string | URL): NavConfig {
        return NavConfig.parse(readFileSync(file, "utf8"));
    }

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
 * The sidebar's navigation model. Build it from `NavConfig`:
 *
 *   const nav = new Nav(NavConfig.load(file).items);
 */
export class Nav {
    constructor(readonly items: readonly NavItem[]) {}

    /** Items by group, keeping the order of `items` within and across groups. */
    groups(): Map<NavGroupId, NavItem[]> {
        const groups = new Map<NavGroupId, NavItem[]>();
        for (const item of this.items) {
            groups.set(item.group, [...(groups.get(item.group) ?? []), item]);
        }
        return groups;
    }

    /**
     * The item for a request path: its route matches exactly or as a prefix
     * followed by `/` (so `/explorer/a/b` is Explorer). The longest match wins,
     * and `/` matches only `/`.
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
