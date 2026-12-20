# HTTP Status and Error Code Guidelines

## Status codes
- Never write HTTP status codes as numeric literals (`200`, `404`, `500`) in code. Use the named constants from Node's built-in `node:http2` module (`constants.HTTP_STATUS_OK`, `HTTP_STATUS_NOT_FOUND`, and so on). They are plain numbers and work with `node:http`.
- Destructure the constants a module needs once, at the top of the module, so the code reads by name.
- Do not add a dependency such as `http-status-codes` for this; the Node built-ins cover it.
- Numeric codes are fine in comments, TSDoc examples, and tests that assert on a response, where the number is what the reader checks.

## Reason phrases and error bodies
- Use `STATUS_CODES` from `node:http` for the standard reason phrase (`STATUS_CODES[404] === "Not Found"`) instead of hand-written messages such as `"Not found"`.
- Build replies through one small helper that defaults the body to the reason phrase, so every error response is consistent.

## Methods
- List the allowed HTTP methods once (for example, `ALLOWED_METHODS`), and derive both the 405 check and the `Allow` header from that list.

## Server errors
- Catch errors thrown while handling a request, log them with `console.error`, and reply with `HTTP_STATUS_INTERNAL_SERVER_ERROR`. One failing request must not stop the server.
- Never send stack traces or internal error messages in the response body.

## Thrown errors
- Throw `Error` with a message that starts with the area and names the field or input at fault, for example `nav config: entry 3: "group" must be one of explore, organize, analyze, footer` or `server config: "port" must be an integer from 0 to 65535`.
- Document each throwing condition with `@throws` (see `style_typescript_comments.md`).

## Example

```ts
import { createServer, STATUS_CODES } from "node:http";
import { constants } from "node:http2";

const { HTTP_STATUS_OK, HTTP_STATUS_NOT_FOUND } = constants;

function reply(status: number, body: string = STATUS_CODES[status] ?? "") {
    return { status, body };
}

reply(HTTP_STATUS_NOT_FOUND);   // { status: 404, body: "Not Found" }
```
