import { mount, unmount } from "svelte";

import APP from "./APP.ts";
import MainLayout from "./ui/MainLayout.svelte";

import Controller from "./platform/web/Controller.ts";

let app: APP | null = null;
let view: ReturnType<typeof mount> | null = null;

function run(): void {
  Controller.init();
  if (!app) app = new APP();
  if (view) unmount(view);
  view = mount(MainLayout, { target: document.getElementById("root")! });
}

window.addEventListener("load", run, false);
