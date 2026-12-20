// Browser entry served at /client.js. Node strips its types, so keep it to
// erasable syntax; the browser loads the imported module from its own route.
import { SidebarToggle } from "../src/services/client.ts";

const toggle = new SidebarToggle(document.body, localStorage);
toggle.restore();
toggle.bind();
