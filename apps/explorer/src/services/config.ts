import { readFileSync } from "node:fs";
import { parse } from "yaml";

/**
 * Where the web server listens, read from YAML (a top-level `server:` map).
 *
 * The caller chooses the file. An invalid value throws an Error that names the
 * field.
 *
 * @example
 * const config = ServerConfig.load("config/apps/explorer/server.yaml");
 * config.url   // "http://localhost:3000"
 */
export class ServerConfig {
    private constructor(
        readonly host: string,
        readonly port: number,
    ) {}

    /**
     * Read and validate a YAML file.
     *
     * @param file - Path or `file:` URL of the YAML file.
     * @throws Error when the file is missing, or its content is invalid (see `parse`).
     *
     * @example
     * ServerConfig.load("config/apps/explorer/server.yaml").port   // 3000
     */
    static load(file: string | URL): ServerConfig {
        return ServerConfig.parse(readFileSync(file, "utf8"));
    }

    /**
     * Validate YAML text with a `server:` map of `host` and `port`.
     *
     * @param text - YAML such as `server: { host: localhost, port: 3000 }`.
     * @throws Error when the YAML is invalid, `host` is not a non-empty string,
     *   or `port` is not an integer from 0 to 65535.
     *
     * @example
     * ServerConfig.parse("server: { host: 0.0.0.0, port: 8080 }").url   // "http://0.0.0.0:8080"
     * ServerConfig.parse("server: { host: localhost, port: web }")
     * // Error: server config: "port" must be an integer from 0 to 65535
     */
    static parse(text: string): ServerConfig {
        const server = (
            parse(text) as { server?: Record<string, unknown> } | null
        )?.server;
        const { host, port } = server ?? {};
        if (typeof host !== "string" || !host.trim()) {
            throw new Error('server config: "host" must be a non-empty string');
        }
        if (
            !Number.isInteger(port) ||
            (port as number) < 0 ||
            (port as number) > 65535
        ) {
            throw new Error(
                'server config: "port" must be an integer from 0 to 65535',
            );
        }
        return new ServerConfig(host, port as number);
    }

    /**
     * The base URL for this host and port.
     *
     * @example
     * ServerConfig.parse("server: { host: localhost, port: 3000 }").url   // "http://localhost:3000"
     */
    get url(): string {
        return `http://${this.host}:${this.port}`;
    }
}
