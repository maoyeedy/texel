import React from "react";
import { createRoot, type Root } from "react-dom/client";

import I18 from "./utils/I18.ts";
import APP from "./APP.ts";
import MainLayout from "./ui/MainLayout.tsx";

import Storage from "./utils/Storage.ts";
import { Observer, GLOBAL_EVENT } from "./Observer.ts";

import languages from "./resources/static/localization/languages.json";

import Controller from "./platform/web/Controller.ts";

let root: Root | null = null;

const STORAGE_LANGUAGE_KEY = "language";

function run(): void {
  Controller.init();
  loadLocalization();
}

function loadLocalization(): void {
  for (let i = 1; i < languages.length; i++) {
    I18.supportedLanguages.push(languages[i].lang);
  }
  I18.path = "static/localization";
  I18.init(Storage.load(STORAGE_LANGUAGE_KEY, false));

  new APP();

  I18.load(renderLayout);

  Observer.on(GLOBAL_EVENT.CHANGE_LANG, setLocale);
}

function renderLayout(): void {
  Controller.updateLocale();
  if (!root) {
    root = createRoot(document.getElementById("root")!);
  }
  root.render(React.createElement(MainLayout));
}

function setLocale(locale: string): void {
  const currentRoot = root;
  if (!currentRoot) return;

  I18.init(locale);
  I18.load(() => {
    Storage.save(STORAGE_LANGUAGE_KEY, I18.currentLocale);
    Controller.updateLocale();
    currentRoot.render(React.createElement(MainLayout));
  });
}

window.addEventListener("load", run, false);
