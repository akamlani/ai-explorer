// Browser script served at /client.js with its types stripped by Node, so use
// erasable syntax only: no enums, no parameter properties.

/** The part of `localStorage` the toggle uses. */
interface Store {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
}

// biome-ignore format: vertical alignment
const KEY       = "sidebar:collapsed";
// biome-ignore format: vertical alignment
const ATTRIBUTE = "data-collapsed";
// biome-ignore format: vertical alignment
const BUTTON    = "[data-sidebar-toggle]";
// biome-ignore format: vertical alignment
const FIELD     = /^(INPUT|TEXTAREA|SELECT)$/;

/**
 * Collapses the sidebar to its icon rail and remembers the choice.
 *
 * The state is the `data-collapsed` attribute on `<body>`, which the stylesheet
 * reads, mirrored in storage. Any `[data-sidebar-toggle]` button and `Cmd/Ctrl+B` flip it.
 *
 * @example
 * const toggle = new SidebarToggle(document.body, localStorage);
 * toggle.restore();   // collapsed again if the last visit left it collapsed
 * toggle.toggle();    // <body data-collapsed>, storage "sidebar:collapsed" = "true"
 */
export class SidebarToggle {
    private readonly body: HTMLElement;
    private readonly store: Store;

    /**
     * @param body - The page's `<body>`, which carries the attribute.
     * @param store - Where to remember the state, usually `localStorage`.
     */
    constructor(body: HTMLElement, store: Store) {
        this.body = body;
        this.store = store;
    }

    /**
     * Return the store `read` gives, or an in-memory one when reading throws.
     *
     * Some browsers throw on the `localStorage` property itself when storage is
     * blocked. The fallback keeps the toggle working without saving the choice.
     *
     * @example
     * SidebarToggle.storage(() => localStorage)   // localStorage, or a Map-backed store if blocked
     */
    static storage(read: () => Store): Store {
        try {
            return read();
        } catch {
            const data = new Map<string, string>();
            return {
                getItem: (key) => data.get(key) ?? null,
                setItem: (key, value) => void data.set(key, value),
            };
        }
    }

    /**
     * Whether the sidebar is collapsed right now.
     *
     * @example
     * toggle.collapsed   // true when <body data-collapsed>
     */
    get collapsed(): boolean {
        return this.body.hasAttribute(ATTRIBUTE);
    }

    /**
     * Collapse or expand the sidebar, and remember the choice.
     *
     * @example
     * toggle.set(true);   // <body data-collapsed>, storage "true"
     */
    set(collapsed: boolean): void {
        this.body.toggleAttribute(ATTRIBUTE, collapsed);
        for (const button of this.body.ownerDocument.querySelectorAll(BUTTON)) {
            button.setAttribute("aria-expanded", String(!collapsed));
        }
        try {
            this.store.setItem(KEY, String(collapsed));
        } catch {} // storage blocked (private mode): still works for this visit
    }

    /**
     * Flip between collapsed and expanded.
     *
     * @example
     * toggle.toggle();   // expanded → <body data-collapsed>, storage "true"
     * toggle.toggle();   // back to expanded, storage "false"
     */
    toggle(): void {
        this.set(!this.collapsed);
    }

    /**
     * Apply the state saved by the last visit, or expanded when there is none.
     *
     * @example
     * toggle.restore();   // storage "true" gives a collapsed sidebar
     */
    restore(): void {
        try {
            this.set(this.store.getItem(KEY) === "true");
        } catch {
            this.set(false);
        }
    }

    /**
     * Wire up the toggle buttons and `Cmd/Ctrl+B`, which is ignored while
     * typing in a field, where it means bold.
     *
     * @example
     * toggle.bind();
     * // a click on <button data-sidebar-toggle> collapses the sidebar
     * // Cmd+B in the search box does nothing; Cmd+B elsewhere toggles
     */
    bind(): void {
        const doc = this.body.ownerDocument;
        doc.addEventListener("click", ({ target }) => {
            if (target instanceof Element && target.closest(BUTTON))
                this.toggle();
        });
        doc.addEventListener("keydown", (event) => {
            const { target, key, metaKey, ctrlKey } = event;
            const typing =
                target instanceof HTMLElement &&
                (target.isContentEditable || FIELD.test(target.tagName));
            if (!typing && (metaKey || ctrlKey) && key.toLowerCase() === "b") {
                event.preventDefault();
                this.toggle();
            }
        });
    }
}
