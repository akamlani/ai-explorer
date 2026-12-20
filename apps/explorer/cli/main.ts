import type { AddressInfo } from "node:net";
import { fileURLToPath } from "node:url";
import { NavConfig } from "../src/core/nav.ts";
import { ServerConfig } from "../src/services/config.ts";
import { ExplorerServer } from "../src/services/server.ts";

/**
 * Start the Knowledge Explorer web server (`make serve`).
 *
 * Loads the nav entries and the host and port from `config/apps/explorer/`, then
 * listens and prints the address.
 *
 * @example
 * main()   // Knowledge Explorer: http://localhost:3000
 */
export function main(): void {
    const dir = new URL("../../../config/apps/explorer/", import.meta.url);
    const { items } = NavConfig.load(new URL("nav.yaml", dir));
    const config = ServerConfig.load(new URL("server.yaml", dir));
    const server = new ExplorerServer(items).listen(config);
    server.on("listening", () => {
        // Port 0 means any free port, so link to the one the server was given.
        const { port } = server.address() as AddressInfo;
        console.log(`Knowledge Explorer: ${config.url(port)}`);
    });
}

// Start only when run directly, not when imported. `import.meta.main` is
// undefined under tsx, so compare the entry file with this module's path.
if (process.argv[1] === fileURLToPath(import.meta.url)) {
    main();
}
