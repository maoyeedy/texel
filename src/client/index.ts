import { mount, unmount } from "svelte";

import APP from "./APP.ts";
import MainLayout from "./ui/MainLayout.svelte";

import Controller from "./platform/web/Controller.ts";

let app: APP | null = null;
let view: ReturnType<typeof mount> | null = null;

function run(): void {
  Controller.init();
  if (!app) app = new APP();
  if (view) void unmount(view);
  view = mount(MainLayout, { target: document.getElementById("root")! });
}

// Mount as early as the DOM allows instead of waiting for window load.
// Deferred module scripts (dev server and production build) execute after
// parsing with readyState "interactive", so #root exists and we mount
// immediately. A classic-script embedding in <head> would run while the
// document is still parsing ("loading"), before #root exists; wait for
// DOMContentLoaded in that case.
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", run, { once: true });
} else {
  run();
}
