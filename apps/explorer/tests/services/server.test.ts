import assert from "node:assert/strict";
import type { Server } from "node:http";
import { constants } from "node:http2";
import type { AddressInfo } from "node:net";
import { after, before, describe, it } from "node:test";
import { NavConfig } from "../../src/core/nav.ts";
import { SidebarToggle } from "../../src/services/client.ts";
import { ServerConfig } from "../../src/services/config.ts";
import { ExplorerServer } from "../../src/services/server.ts";

const {
    HTTP_STATUS_OK,
    HTTP_STATUS_NOT_FOUND,
    HTTP_STATUS_METHOD_NOT_ALLOWED,
} = constants;

const NAV_FILE = new URL(
    "../../../../config/apps/explorer/nav.yaml",
    import.meta.url,
);
const items = NavConfig.load(NAV_FILE).items;
const explorer = new ExplorerServer(items);

describe("ExplorerServer.handle", () => {
    it("serves every nav route as an HTML page with the sidebar", () => {
        for (const item of items) {
            const reply = explorer.handle("GET", item.route);
            assert.equal(reply.status, HTTP_STATUS_OK, item.route);
            assert.match(reply.type, /^text\/html/);
            assert.match(reply.body, /<nav class="sidebar"/, item.route);
        }
    });

    it("answers an unknown route with 404", () => {
        assert.equal(
            explorer.handle("GET", "/missing").status,
            HTTP_STATUS_NOT_FOUND,
        );
    });

    it("marks Explorer as the current page for a nested path", () => {
        const reply = explorer.handle("GET", "/explorer/a/b");
        assert.equal(reply.status, HTTP_STATUS_OK);
        assert.match(
            reply.body,
            /<a [^>]*href="\/explorer"[^>]*aria-current="page"/,
        );
    });

    it("serves the stylesheet as CSS", () => {
        const reply = explorer.handle("GET", "/styles.css");
        assert.equal(reply.status, HTTP_STATUS_OK);
        assert.match(reply.type, /^text\/css/);
        assert.match(reply.body, /:root/);
    });

    it("serves the browser entry as JavaScript with its types stripped", () => {
        const reply = explorer.handle("GET", "/client.js");
        assert.equal(reply.status, HTTP_STATUS_OK);
        assert.match(reply.type, /^text\/javascript/);
        assert.match(reply.body, /from "\.\.\/src\/services\/client\.ts"/);
        assert.doesNotMatch(reply.body, /: HTMLElement/);
    });

    it("serves the imported module at its .ts path", () => {
        const reply = explorer.handle("GET", "/src/services/client.ts");
        assert.equal(reply.status, HTTP_STATUS_OK);
        assert.match(reply.type, /^text\/javascript/);
        assert.match(reply.body, /class SidebarToggle/);
    });

    it("rejects methods other than GET and HEAD with 405", () => {
        assert.equal(
            explorer.handle("POST", "/").status,
            HTTP_STATUS_METHOD_NOT_ALLOWED,
        );
    });
});

describe("ExplorerServer.listen", () => {
    let server: Server;
    let base: string;

    before(async () => {
        server = explorer.listen({ host: "127.0.0.1", port: 0 });
        await new Promise<void>((resolve) => server.once("listening", resolve));
        const { port } = server.address() as AddressInfo;
        base = `http://127.0.0.1:${port}`;
    });

    after(() => new Promise<void>((resolve) => server.close(() => resolve())));

    it("responds over HTTP with 200 and the HTML content type", async () => {
        const response = await fetch(`${base}/explorer`);
        assert.equal(response.status, HTTP_STATUS_OK);
        assert.match(response.headers.get("content-type") ?? "", /^text\/html/);
        assert.match(await response.text(), /<nav class="sidebar"/);
    });

    it("answers HEAD with the headers and no body", async () => {
        const response = await fetch(`${base}/explorer`, { method: "HEAD" });
        assert.equal(response.status, HTTP_STATUS_OK);
        assert.equal(await response.text(), "");
    });

    it("sends an Allow header with 405", async () => {
        const response = await fetch(`${base}/`, { method: "POST" });
        assert.equal(response.status, HTTP_STATUS_METHOD_NOT_ALLOWED);
        assert.equal(response.headers.get("allow"), "GET, HEAD");
    });
});

describe("ServerConfig", () => {
    it("reads host and port from server.yaml", () => {
        const config = ServerConfig.parse(
            "server:\n  host: localhost\n  port: 3000\n",
        );
        assert.equal(config.host, "localhost");
        assert.equal(config.port, 3000);
        assert.equal(config.url(), "http://localhost:3000");
    });

    it("builds the link from the port the server was given", () => {
        const config = ServerConfig.parse(
            "server: { host: localhost, port: 0 }",
        );
        assert.equal(config.url(51234), "http://localhost:51234");
    });

    it("brackets an IPv6 host in the link", () => {
        const config = ServerConfig.parse(
            'server: { host: "::1", port: 3000 }',
        );
        assert.equal(config.url(), "http://[::1]:3000");
    });

    it("rejects a port outside 0 to 65535 and names the field", () => {
        assert.throws(
            () =>
                ServerConfig.parse(
                    "server:\n  host: localhost\n  port: 70000\n",
                ),
            /"port" must be an integer from 0 to 65535/,
        );
    });
});

describe("SidebarToggle", () => {
    /** A body element with only the attribute and owner-document hooks the toggle uses. */
    function fakeBody() {
        const attributes = new Set<string>();
        const buttons = [
            {
                attrs: new Map<string, string>(),
                setAttribute(k: string, v: string) {
                    this.attrs.set(k, v);
                },
            },
        ];
        const body = {
            hasAttribute: (name: string) => attributes.has(name),
            toggleAttribute: (name: string, force?: boolean) => {
                if (force) attributes.add(name);
                else attributes.delete(name);
                return attributes.has(name);
            },
            ownerDocument: { querySelectorAll: () => buttons },
        };
        return { body: body as unknown as HTMLElement, buttons };
    }

    /** A storage object backed by a plain map. */
    function fakeStore(initial: Record<string, string> = {}) {
        const data = new Map(Object.entries(initial));
        // biome-ignore format: vertical alignment
        return {
            data:    data,
            getItem: (key: string) => data.get(key) ?? null,
            setItem: (key: string, value: string) => void data.set(key, value),
        };
    }

    it("starts expanded when nothing is saved", () => {
        const { body } = fakeBody();
        const toggle = new SidebarToggle(body, fakeStore());
        toggle.restore();
        assert.equal(toggle.collapsed, false);
    });

    it("restores a collapsed sidebar saved by the last visit", () => {
        const { body } = fakeBody();
        const toggle = new SidebarToggle(
            body,
            fakeStore({ "sidebar:collapsed": "true" }),
        );
        toggle.restore();
        assert.equal(toggle.collapsed, true);
    });

    it("toggles the state, saves it, and keeps aria-expanded in step", () => {
        const { body, buttons } = fakeBody();
        const store = fakeStore();
        const toggle = new SidebarToggle(body, store);
        toggle.toggle();
        assert.equal(toggle.collapsed, true);
        assert.equal(store.data.get("sidebar:collapsed"), "true");
        assert.equal(buttons[0].attrs.get("aria-expanded"), "false");
    });

    it("still toggles when storage throws", () => {
        const { body } = fakeBody();
        const broken = {
            getItem: () => {
                throw new Error("blocked");
            },
            setItem: () => {
                throw new Error("blocked");
            },
        };
        const toggle = new SidebarToggle(body, broken);
        toggle.restore();
        toggle.toggle();
        assert.equal(toggle.collapsed, true);
    });

    it("falls back to an in-memory store when reading localStorage throws", () => {
        const store = SidebarToggle.storage(() => {
            throw new Error("SecurityError");
        });
        store.setItem("sidebar:collapsed", "true");
        assert.equal(store.getItem("sidebar:collapsed"), "true");
    });

    it("uses the real store when it can be read", () => {
        const real = fakeStore();
        assert.equal(
            SidebarToggle.storage(() => real),
            real,
        );
    });
});
