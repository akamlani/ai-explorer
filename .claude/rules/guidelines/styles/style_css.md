# CSS Style Guidelines

## Comments
- Put a comment directly above the rule it describes, with no blank line between them. A blank line before the comment separates it from the previous rule.
- Use one short comment per section or non-obvious rule. Do not narrate what a declaration does.
- Keep the file header comment on the first line, followed by one blank line.

## Layout of the file
- Declare shared values (colors, sizes, radius, timing) once as custom properties on `:root`, and use `var(--name)` everywhere else. No repeated literal values.
- Align the values of related custom properties in one column (see `style_typescript.md` for the same idea). A blank line separates groups, such as colors from sizes.
- Order rules from general to specific: `:root`, resets, page layout, components, state variants (collapsed, active, focus), then media queries.
- Keep media queries at the end, and put the rules a query overrides inside it.

## Selectors
- Style by class or data attribute, not by element nesting. State comes from attributes the markup already carries (`aria-current`, `data-collapsed`), not from extra classes.
- Give every interactive element a visible `:focus-visible` style.
- Respect `prefers-reduced-motion` for any transition.

## Example

```css
:root {
  --border: light-dark(#e2e5ea, #272b33);
  --radius: 0.5rem;
}

/* Collapsed: an icon rail. Links keep their aria-label as the tooltip. */
body[data-collapsed] .nav-label {
  display: none;
}

.nav-link:focus-visible {
  outline: 2px solid var(--accent);
}
```
