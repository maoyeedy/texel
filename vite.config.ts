import { createRequire } from "node:module";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { defineConfig } from "vite";

const ROOT = fileURLToPath(new URL(".", import.meta.url));
const RESOURCES = resolve(ROOT, "src/client/resources");
const ENTRY = resolve(ROOT, "src/client/index.ts").replaceAll("\\", "/");
const require = createRequire(import.meta.url);
const EVENTS = require.resolve("events/events.js");
const TIMERS = require.resolve("timers-browserify");
const ENTRY_SCRIPT = /<script\b[^>]*\bsrc\s*=\s*["']static\/js\/index\.js["'][^>]*>\s*<\/script\s*>/i;

export default defineConfig(({ mode }) => ({
  root: RESOURCES,
  publicDir: RESOURCES,
  base: "./",
  resolve: {
    alias: [
      { find: /^events$/, replacement: EVENTS },
      { find: /^timers$/, replacement: TIMERS },
    ],
  },
  plugins: [
    svelte({ configFile: resolve(ROOT, "svelte.config.js"), emitCss: false }),
    {
      name: "texel-entry",
      transformIndexHtml: {
        order: "pre",
        handler(html) {
          if (!ENTRY_SCRIPT.test(html)) {
            throw new Error("texel-entry: static/js/index.js script placeholder not found in index.html");
          }
          return html.replace(ENTRY_SCRIPT, `<script type="module" src="/@fs/${ENTRY}"></script>`).replaceAll(/(href|src)="static\//g, '$1="/static/');
        },
      },
    },
    {
      // Without it a reload shows an empty page until the script is in. Vite drops the attribute from the
      // built HTML, so it is added after Vite's own changes.
      name: "texel-blocking-entry",
      transformIndexHtml: {
        order: "post",
        handler: (html) => html.replaceAll('<script type="module"', '<script type="module" blocking="render"'),
      },
    },
  ],
  define: {
    PLATFORM: '"web"',
    "process.env.NODE_ENV": JSON.stringify(mode),
  },
  build: {
    outDir: resolve(ROOT, "dist"),
    emptyOutDir: true,
    sourcemap: true,
    rollupOptions: {
      input: resolve(RESOURCES, "index.html"),
      output: {
        entryFileNames: "static/js/index.js",
        chunkFileNames: "static/js/[name]-[hash].js",
        assetFileNames: "static/assets/[name]-[hash][extname]",
      },
    },
  },
  server: {
    host: "127.0.0.1",
    port: 4000,
    strictPort: true,
    fs: { allow: [ROOT] },
  },
}));
