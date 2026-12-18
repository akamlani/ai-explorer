# TypeScript Style Guidelines

## Vertical Alignment
- Vertically align the right-hand side of related attributes so the values line up in one column:
  - interface and type-literal members: align the types after the `:`
  - object literals (for example `NAV_ITEMS` entries): align the values after the `:`
  - union members split over several lines: keep one member per line under the `=`
- Pad with spaces after the `:` so the first character of each value starts in the same column. The longest name in the block sets the column.
- Biome's formatter removes alignment spaces. Put `// biome-ignore format: vertical alignment` on the line directly above each aligned declaration so `make lint` keeps passing. Use it only on aligned blocks; the rest of the file stays formatter-managed.

## Example

```ts
// biome-ignore format: vertical alignment
export interface NavItem {
    readonly id:          string;
    readonly label:       string;
    readonly description: string;
}
```
