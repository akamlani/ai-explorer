import * as lucide from "lucide-static";

/** SVG markup for a Lucide icon by name (for example `House`). Throws on an unknown name. */
export function iconSvg(name: string): string {
    const svg: unknown = (lucide as Record<string, unknown>)[name];
    if (typeof svg !== "string") {
        throw new Error(`unknown icon: "${name}"`);
    }
    return svg;
}
