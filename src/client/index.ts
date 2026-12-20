import { mount } from "svelte";

import APP from "./APP.ts";
import MainLayout from "./ui/MainLayout.svelte";

import Controller from "./platform/web/Controller.ts";

function run(): void {
  Controller.init();
  new APP();
  mount(MainLayout, { target: document.getElementById("root")! });
}

window.addEventListener("load", run, false);
