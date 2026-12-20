import { iconSvg } from "../core/icons.ts";
import { Nav } from "../core/nav.ts";
import {
    type KnowledgeRepository,
    NAV_GROUP_IDS,
    type NavGroupId,
    type NavItem,
} from "../core/types.ts";
import { Template } from "./utils.ts";

/** Section labels; the footer has none. */
// biome-ignore format: vertical alignment
const SECTION_LABELS: Partial<Record<NavGroupId, string>> = {
    explore:  "Explore",
    organize: "Organize",
    analyze:  "Analyze",
};

/**
 * The sidebar: repository header, grouped links, and a pinned footer.
 *
 * The markup lives in `templates/sidebar.html`; this class only fills it in.
 *
 * @example
 * const nav = new Nav(NavConfig.load(file).items);
 * const notes = { id: "n", name: "My Notes", source: { kind: "local", path: "~/notes" } };
 * new Sidebar(nav.items, notes).render("/explorer/docs")
 * // <nav class="sidebar" …>: "My Notes" with the local badge, Explorer marked current
 */
export class Sidebar {
    // biome-ignore format: vertical alignment
    private static readonly templates = {
        sidebar:    Template.load("sidebar", "sidebar"),
        repository: Template.load("sidebar", "repository"),
        group:      Template.load("sidebar", "group"),
        link:       Template.load("sidebar", "link"),
    };

    private readonly nav: Nav;

    /**
     * Create a sidebar for nav entries and an optional repository.
     *
     * @param items - Nav entries, usually `NavConfig.load(file).items`.
     * @param repository - Repository to show in the header; omit for none.
     */
    constructor(
        items: readonly NavItem[],
        private readonly repository?: KnowledgeRepository,
    ) {
        this.nav = new Nav(items);
    }

    /**
     * Render the sidebar for a request path.
     *
     * The link whose route matches gets `aria-current="page"`; the rest get
     * `"false"`. Nested paths match their section.
     *
     * @param activePath - Request path, such as `/explorer/notes/2026`.
     *
     * @example
     * sidebar.render("/search")    // Search link has aria-current="page"
     * sidebar.render("/unknown")   // no link is current
     */
    render(activePath: string): string {
        const { sidebar, group } = Sidebar.templates;
        const active = this.nav.findActive(activePath);
        const groups = this.nav.groups();
        const sections = NAV_GROUP_IDS.filter((id) => groups.has(id)).map(
            (id) =>
                group.render({
                    group: id,
                    label: SECTION_LABELS[id] ?? "",
                    links: (groups.get(id) ?? [])
                        .map((item) => this.link(item, item === active))
                        .join("\n"),
                }),
        );
        // biome-ignore format: vertical alignment
        return sidebar.render({
            toggleIcon: iconSvg("PanelLeft"),
            repository: this.repository ? this.header(this.repository) : "",
            groups:     sections.join("\n"),
        });
    }

    /** One nav link, such as the Graph entry with its icon and label. */
    private link(item: NavItem, isActive: boolean): string {
        // biome-ignore format: vertical alignment
        return Sidebar.templates.link.render({
            route:   item.route,
            label:   item.label,
            current: isActive ? "page" : "false",
            icon:    iconSvg(item.icon),
        });
    }

    /** Repository switcher: a folder badge for a local source, a cloud badge for a remote one. */
    private header({ name, source }: KnowledgeRepository): string {
        // biome-ignore format: vertical alignment
        return Sidebar.templates.repository.render({
            source: source.kind,
            name,
            icon:   iconSvg(source.kind === "local" ? "FolderOpen" : "Cloud"),
        });
    }
}
