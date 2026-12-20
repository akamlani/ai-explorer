import { readFileSync } from "node:fs";
import { createServer, type Server, STATUS_CODES } from "node:http";
import { constants } from "node:http2";
import { stripTypeScriptTypes } from "node:module";
import { Nav } from "../core/nav.ts";
import type { KnowledgeRepository, NavItem } from "../core/types.ts";
import { Page } from "../ui/page.ts";
import type { ServerConfig } from "./config.ts";

/** What the server sends back for one request. */
// biome-ignore format: vertical alignment
export interface Reply {
    readonly status: number;
    readonly type:   string;
    readonly body:   string;
}

// biome-ignore format: vertical alignment
const TYPES = {
    html: "text/html; charset=utf-8",
    css:  "text/css; charset=utf-8",
    js:   "text/javascript; charset=utf-8",
    text: "text/plain; charset=utf-8",
} as const;

const {
    HTTP_STATUS_OK,
    HTTP_STATUS_NOT_FOUND,
    HTTP_STATUS_METHOD_NOT_ALLOWED,
    HTTP_STATUS_INTERNAL_SERVER_ERROR,
} = constants;

const ALLOWED_METHODS = ["GET", "HEAD"];

// Browser scripts, by URL path, relative to this file. The entry imports the
// class by its `.ts` path, so that module is served too.
// biome-ignore format: vertical alignment
const SCRIPTS: Record<string, string> = {
    "/client.js":              "../../cli/client.ts",
    "/src/services/client.ts": "./client.ts",
};

/**
 * The Knowledge Explorer web server: one page per nav route, plus the
 * stylesheet and client script that every page links.
 *
 * Nested paths resolve to their section, so `/explorer/notes` shows the
 * Explorer page. Anything else is a 404.
 *
 * @example
 * const nav    = NavConfig.load("config/apps/explorer/nav.yaml");
 * const config = ServerConfig.load("config/apps/explorer/server.yaml");
 * new ExplorerServer(nav.items).listen(config);   // serves http://localhost:3000
 */
export class ExplorerServer {
    private readonly nav: Nav;
    private readonly page: Page;

    /**
     * Create a server for the given nav entries.
     *
     * @param items - Nav entries, usually `NavConfig.load(file).items`.
     * @param repository - Repository to show in each sidebar header; omit for none.
     */
    constructor(items: readonly NavItem[], repository?: KnowledgeRepository) {
        this.nav = new Nav(items);
        this.page = new Page(items, repository);
    }

    /**
     * Decide the reply for a request, without any network I/O.
     *
     * Assets are read on each request, so edits show up without a restart.
     * Browser scripts are served as JavaScript with their types stripped.
     *
     * @param method - HTTP method; only `GET` and `HEAD` are allowed.
     * @param url - Request URL, such as `/graph?view=all`.
     *
     * @example
     * server.handle("GET", "/explorer/notes").status   // 200, the Explorer page
     * server.handle("GET", "/client.js").type          // "text/javascript; charset=utf-8"
     * server.handle("GET", "/missing").status          // 404
     * server.handle("POST", "/").status                // 405
     */
    handle(method: string, url: string): Reply {
        if (!ALLOWED_METHODS.includes(method)) {
            return ExplorerServer.reply(HTTP_STATUS_METHOD_NOT_ALLOWED);
        }
        const { pathname } = new URL(url, "http://localhost");
        if (pathname === "/styles.css") {
            return ExplorerServer.reply(
                HTTP_STATUS_OK,
                TYPES.css,
                ExplorerServer.asset("../ui/styles.css"),
            );
        }
        if (pathname in SCRIPTS) {
            const js = stripTypeScriptTypes(
                ExplorerServer.asset(SCRIPTS[pathname]),
            );
            return ExplorerServer.reply(HTTP_STATUS_OK, TYPES.js, js);
        }
        const item = this.nav.findActive(pathname);
        return item
            ? ExplorerServer.reply(
                  HTTP_STATUS_OK,
                  TYPES.html,
                  this.page.render(item),
              )
            : ExplorerServer.reply(HTTP_STATUS_NOT_FOUND);
    }

    /**
     * Start listening for HTTP requests.
     *
     * A request that fails while rendering gets a 500 instead of stopping the server.
     *
     * @param config - Host and port, usually `ServerConfig.load(file)`. Port `0`
     *   picks a free port, which is useful in tests.
     *
     * @example
     * const server = explorer.listen({ host: "127.0.0.1", port: 0 });
     * server.on("listening", () => console.log(server.address()));   // { port: 51234, … }
     */
    listen({ host, port }: Pick<ServerConfig, "host" | "port">): Server {
        const server = createServer((request, response) => {
            const method = request.method ?? "GET";
            const reply = this.respond(method, request.url ?? "/");
            const allow =
                reply.status === HTTP_STATUS_METHOD_NOT_ALLOWED
                    ? { allow: ALLOWED_METHODS.join(", ") }
                    : {};
            response.writeHead(reply.status, {
                "content-type": reply.type,
                ...allow,
            });
            response.end(method === "HEAD" ? undefined : reply.body);
        });
        return server.listen(port, host);
    }

    /** `handle`, but a thrown error becomes a logged 500 rather than a crash. */
    private respond(method: string, url: string): Reply {
        try {
            return this.handle(method, url);
        } catch (error) {
            console.error(error);
            return ExplorerServer.reply(HTTP_STATUS_INTERNAL_SERVER_ERROR);
        }
    }

    /** A reply whose body defaults to the standard reason phrase, such as `Not Found`. */
    private static reply(
        status: number,
        type: string = TYPES.text,
        body: string = STATUS_CODES[status] ?? "",
    ): Reply {
        return { status, type, body };
    }

    /** Read a browser asset by path relative to this file, such as `./client.ts`. */
    private static asset(path: string): string {
        return readFileSync(new URL(path, import.meta.url), "utf8");
    }
}
