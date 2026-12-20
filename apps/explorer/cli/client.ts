// Browser entry served at /client.js. Node strips its types, so keep it to
// erasable syntax; the browser loads the imported module from its own route.
import { SidebarToggle } from "../src/services/client.ts";

// Reading localStorage can itself throw when storage is blocked.
const store = SidebarToggle.storage(() => localStorage);
const toggle = new SidebarToggle(document.body, store);
toggle.restore();
toggle.bind();
