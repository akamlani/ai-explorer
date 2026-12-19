import * as lucide from "lucide-static";

/**
 * Return the SVG markup for a Lucide icon.
 *
 * @param name - Lucide icon name in PascalCase, as used in `nav.yaml`.
 * @throws Error when no icon has that name.
 *
 * @example
 * iconSvg("FolderTree")   // '<svg …>…</svg>'
 * iconSvg("Folder Tree")  // Error: unknown icon: "Folder Tree"
 */
export function iconSvg(name: string): string {
    const svg: unknown = (lucide as Record<string, unknown>)[name];
    if (typeof svg !== "string") {
        throw new Error(`unknown icon: "${name}"`);
    }
    return svg;
}
