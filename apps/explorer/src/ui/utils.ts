import { readFileSync } from "node:fs";

const ENTITIES: Record<string, string> = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
};

/**
 * Escape text for use in HTML content or a quoted attribute value.
 *
 * @example
 * escapeHtml('My <Notes> & "Ideas"')   // 'My &lt;Notes&gt; &amp; &quot;Ideas&quot;'
 */
export function escapeHtml(text: string): string {
    return text.replace(/[&<>"']/g, (char) => ENTITIES[char] ?? char);
}

/**
 * An HTML template kept apart from the render code, filled in with values.
 *
 * A file holds one template, or several named `<template id="…">` blocks.
 * `{{name}}` inserts escaped text; `{{{name}}}` inserts trusted HTML as is
 * (icons, rendered fragments), re-indented to the placeholder's column so
 * nested output stays readable.
 *
 * @example
 * const link = Template.load("sidebar", "link");
 * link.render({ route: "/search", label: "Search", current: "false", icon: svg });
 * // <li> <a href="/search" aria-label="Search" …> … </a> </li>
 */
export class Template {
    private constructor(private readonly text: string) {}

    /**
     * Load a template from `templates/<file>.html`.
     *
     * @param file - File name without the `.html` extension.
     * @param id - The `<template id>` block to use; omit to use the whole file.
     * @throws Error when the file cannot be read, or when `id` is not a block in it.
     *
     * @example
     * Template.load("page")               // the whole page.html
     * Template.load("sidebar", "group")   // the <template id="group"> block
     * Template.load("sidebar", "nope")    // Error: template: no block "nope" in sidebar.html
     */
    static load(file: string, id?: string): Template {
        // Normalize CRLF checkouts so the block pattern can match on "\n".
        const source = readFileSync(
            new URL(`./templates/${file}.html`, import.meta.url),
            "utf8",
        ).replace(/\r\n?/g, "\n");
        if (id === undefined) {
            return new Template(source.trim());
        }
        const block = new RegExp(
            `<template id="${id}">\\n([\\s\\S]*?)\\n\\s*</template>`,
        ).exec(source);
        if (!block) {
            throw new Error(`template: no block "${id}" in ${file}.html`);
        }
        return new Template(Template.dedent(block[1] ?? ""));
    }

    /** Remove the common leading indent so a block starts at column 0. */
    private static dedent(text: string): string {
        const lines = text.split("\n");
        const indents = lines
            .filter((line) => line.trim())
            .map((line) => /^ */.exec(line)?.[0].length ?? 0);
        const cut = Math.min(...indents);
        return lines
            .map((line) => line.slice(cut))
            .join("\n")
            .trim();
    }

    /**
     * Fill in the placeholders.
     *
     * @param values - Text for each placeholder, by name.
     * @throws Error when a placeholder has no value.
     *
     * @example
     * // template: <a href="{{route}}">{{label}}</a>
     * t.render({ route: "/search", label: "Q&A" })   // <a href="/search">Q&amp;A</a>
     * t.render({ route: "/search" })                  // Error: template: no value for "label"
     */
    render(values: Readonly<Record<string, string>>): string {
        return this.text.replace(
            /\{\{\{(\w+)\}\}\}|\{\{(\w+)\}\}/g,
            (
                _,
                raw: string | undefined,
                escaped: string | undefined,
                at: number,
            ) => {
                const key = raw ?? escaped ?? "";
                const value = values[key];
                if (value === undefined) {
                    throw new Error(`template: no value for "${key}"`);
                }
                if (!raw) {
                    return escapeHtml(value);
                }
                const line = this.text.slice(
                    this.text.lastIndexOf("\n", at) + 1,
                    at,
                );
                const indent = line.trim() ? "" : line;
                return value.trim().split("\n").join(`\n${indent}`);
            },
        );
    }
}
