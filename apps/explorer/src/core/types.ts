/** Sidebar section a navigation item belongs to. `footer` is pinned to the bottom. */
export type NavGroupId = (typeof NAV_GROUP_IDS)[number];

/** Valid sidebar groups, in display order. Used to validate the nav config. */
export const NAV_GROUP_IDS = [
    "explore",
    "organize",
    "analyze",
    "footer",
] as const;

/** One sidebar entry. Each entry opens its own page at `route`. */
// biome-ignore format: vertical alignment
export interface NavItem {
    readonly id:          string;
    readonly label:       string;
    readonly route:       string;
    readonly icon:        string;
    readonly group:       NavGroupId;
    readonly description: string;
}

/** A knowledge repository stored in a local folder (with nested subdirectories). */
// biome-ignore format: vertical alignment
export interface LocalSource {
    readonly kind: "local";
    readonly path: string;
}

/**
 * A knowledge repository hosted remotely.
 * `provider` stays an open string until the remote source types are chosen.
 */
// biome-ignore format: vertical alignment
export interface RemoteSource {
    readonly kind:     "remote";
    readonly provider: string;
    readonly url:      string;
}

/** Where a knowledge repository lives. Narrow on `kind` to reach the variant's fields. */
export type RepositorySource = LocalSource | RemoteSource;

/** A knowledge repository shown in the sidebar's repository switcher. */
// biome-ignore format: vertical alignment
export interface KnowledgeRepository {
    readonly id:     string;
    readonly name:   string;
    readonly source: RepositorySource;
}
