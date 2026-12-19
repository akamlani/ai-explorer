import type { KnowledgeRepository, NavItem } from "../core/types.ts";
import { Sidebar } from "./sidebar.ts";
import { Template } from "./utils.ts";

/**
 * A full HTML page: the sidebar plus a placeholder `<main>` for one nav item.
 *
 * The markup lives in `templates/page.html`; this class only fills it in.
 *
 * @example
 * const nav = new Nav(NavConfig.load(file).items);
 * const page = new Page(nav.items, notes);
 * page.render(nav.findActive("/graph")!)   // <!DOCTYPE html> … <h1>Graph</h1> …
 */
export class Page {
    private static readonly template = Template.load("page");

    private readonly sidebar: Sidebar;

    /**
     * Create a page that shows nav entries and an optional repository.
     *
     * @param items - Nav entries, usually `NavConfig.load(file).items`.
     * @param repository - Repository to show in the sidebar header; omit for none.
     */
    constructor(items: readonly NavItem[], repository?: KnowledgeRepository) {
        this.sidebar = new Sidebar(items, repository);
    }

    /**
     * Render the page for one nav item; its sidebar link is the current one.
     * The label and description are escaped.
     *
     * @param item - The nav entry to show, such as the Settings entry.
     *
     * @example
     * page.render(settings)   // <title>Settings · Knowledge Explorer</title>, Settings link current
     */
    render(item: NavItem): string {
        // biome-ignore format: vertical alignment
        return Page.template.render({
            label:       item.label,
            description: item.description,
            sidebar:     this.sidebar.render(item.route),
        });
    }
}
