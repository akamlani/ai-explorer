# TypeScript Comment Guidelines

Document code with TSDoc comments (`/** … */`), the TypeScript counterpart of Python docstrings. The comment goes directly above the declaration, and the types stay in the signature, so never repeat them in the comment (no `{string}`, no `@type`).

## What to document
- Every exported class, function, interface, and type alias.
- Every public method, and every constructor that takes arguments.
- Private members only when the behavior is not obvious from the name.
- Interface members only when a field is not self-explanatory. Put the `/** … */` on the line above the member and keep the aligned block intact (see `style_typescript.md`).

## Structure
1. **Summary:** one sentence that says what it does, not how. Start with a verb for functions and methods (`Render …`, `Escape …`), and with a noun phrase for classes and types.
2. **Detail** (optional): rules, edge cases, or why it exists, in a short paragraph.
3. **Tags**, only when the name and type do not already say it:
   - `@param name - meaning`: a unit, a format, an allowed range, or a surprising default.
   - `@returns`: what the value represents, when it is not obvious.
   - `@throws`: each condition that throws, with the error's meaning.
4. **`@example`:** required for every exported class and function and every public method (see below).

## Examples
- Use realistic values from this project (real routes such as `/explorer`, real labels such as `Repositories`, a repository such as `My Notes`), not `foo`, `bar`, or `test`.
- Show the call and the result: the returned value, the output, or the error, written as a trailing `//` comment.
- Keep each example to about six lines. For a class, show construction and the main call together.
- Show the edge case that most often surprises a caller (an unknown name, a nested path, a value that gets escaped).
- Examples must be correct. Update them when behavior changes.

## Style
- Write in plain present tense. Leave out filler such as "This function is used to".
- Prefer `//` comments only for the *why* of a specific line, never to narrate what the code does.
- Keep comments short, and follow the vertical alignment rule for any aligned block they sit in.

## Example

````ts
/**
 * Find the nav item for a request path.
 *
 * A route matches exactly or as a parent prefix, so nested paths resolve to
 * their section. The longest match wins, and `/` matches only `/`.
 *
 * @param path - Request path, such as `/explorer/notes/2026`.
 * @returns The matching item, or `undefined` when no route matches.
 *
 * @example
 * nav.findActive("/explorer/notes/2026")?.label   // "Explorer"
 * nav.findActive("/explorerx")                    // undefined
 */
findActive(path: string): NavItem | undefined { … }
````
