import React from "react";
import { createRoot, type Root } from "react-dom/client";

import APP from "./APP.ts";
import MainLayout from "./ui/MainLayout.tsx";

import Controller from "./platform/web/Controller.ts";

let root: Root | null = null;

function run(): void {
  Controller.init();
  new APP();
  renderLayout();
}

function renderLayout(): void {
  if (!root) {
    root = createRoot(document.getElementById("root")!);
  }
  root.render(React.createElement(MainLayout));
}

window.addEventListener("load", run, false);
