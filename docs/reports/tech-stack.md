# Tech stack -- texel

Probed from the repo itself (installed `node_modules` versions, config files, file inventory), not from memory. Versions are as installed at writing time.

## Toolchain

| Layer                             | Choice                       | Installed                           | Role                                                                                  |
| --------------------------------- | ---------------------------- | ----------------------------------- | ------------------------------------------------------------------------------------- |
| Runtime, package manager, scripts | Bun                          | 1.5.0 (`packageManager`, `engines`) | Runs scripts, tests, lint, fmt, typecheck, and `bun compile`                          |
| Language                          | TypeScript                   | 5.9.3                               | Strict mode; `.ts` extensions in import specifiers                                    |
| Build and dev server              | Vite                         | 8.4.4                               | Driven by `scripts/build.ts` (bundle + size report) and `scripts/dev.ts` (HMR server) |
| UI framework                      | Svelte 5                     | 5.63.0                              | Runes-mode components, client-only SPA                                                |
| Svelte Vite integration           | @sveltejs/vite-plugin-svelte | 7.3.3                               | Compiles `.svelte` in the Vite pipeline                                               |
| `.svelte` diagnostics             | svelte-check                 | 4.8.1                               | The only type/diagnostic gate for `.svelte` files                                     |
| Tests                             | bun:test                     | bundled with Bun                    | Scoped to `test/`                                                                     |

## Framework choice -- quick compare

`docs/REWRITE-DECISIONS.md` records the history: the first pass used React class components with `Bun.build`/`Bun.serve`, superseded by Svelte 5 + Vite when the UI needed component tooling and HMR; SvelteKit was explicitly rejected for this SPA. Runtime-size figures are third-party 2026 measurements, not this repo's benchmarks.

| Option             | Model                                      | Runtime shipped to the browser                                                    | Fit with the APP/Observer contracts        | Verdict for texel                                                     |
| ------------------ | ------------------------------------------ | --------------------------------------------------------------------------------- | ------------------------------------------ | --------------------------------------------------------------------- |
| Svelte 5 (chosen)  | Compile-time components; runes are signals | Minimal -- no VDOM runtime; third-party floors put a minimal app near 2-5 kB gzip | Component-local runes coexist with the bus | Chosen; 19 components; svelte-check gates `.svelte`                   |
| React (first pass) | VDOM reconciler with hooks                 | Reconciler + ReactDOM always shipped; third-party floors near 40-45 kB gzip       | Bus subscriptions need effect boilerplate  | Superseded when the UI needed component tooling and HMR               |
| Vue 3              | Proxy reactivity + VDOM                    | Reactivity and VDOM runtime shipped                                               | Composition API works with external stores | Viable alternative; heavier shipped runtime than Svelte               |
| Solid              | Fine-grained signals, no VDOM              | Small signals runtime                                                             | Signals coexist with external stores       | Closest competitor; JSX and smaller ecosystem; runes narrowed the gap |
| SvelteKit          | Svelte plus router, SSR, adapters          | Svelte runtime plus framework machinery                                           | Same as Svelte                             | Rejected: static SPA on GitHub Pages, no SSR or routing needs         |

Build tooling followed the same path: `Bun.build`/`Bun.serve` in the first pass, replaced by Vite for component tooling and HMR (`scripts/dev.ts`, `scripts/build.ts` wrap Vite). Bun remains the runtime, test runner, linter/formatter, type checker, and CLI compiler.

### Svelte 5 vs Solid -- deeper compare

Runtime and performance are a wash at this tier (third-party 2026 data): on the same benchmark app, brotli-compressed JS comes out near Solid ~2.58 kB, Svelte ~2.88 kB, React ~4.41 kB, and both sit in the top tier next to vanilla on js-framework-benchmark. Svelte 5's full client runtime is 36.8 kB gzip but tree-shakes to ~14.9 kB for `mount` alone; Solid ships a fixed ~8 kB gzip core. The decision therefore rests on kit fit and ergonomics, not speed.

| Dimension                               | Svelte 5                                                                                                              | Solid                                                                                                                                            | Edge               |
| --------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------ |
| Bun kit coverage (probed in a temp dir) | `.svelte` is skipped by `bun lint`, excluded from `bun fmt`, and unread by `bun check`; svelte-check is a fourth tool | `.tsx` is linted, formatted, and type-checked natively by Bun (probe: lint found 2 problems, fmt flagged the file, check reported TS2322/TS2367) | Solid              |
| Gate complexity                         | `bun check` + svelte-check + lint + fmt                                                                               | `bun check` + lint + fmt -- one tool fewer, no fmt exclusion, no upstream-blocked lint gap                                                       | Solid              |
| Scoped styles                           | Built-in `<style>` per component; 19 of 19 components here use one                                                    | No built-in scoping; needs CSS modules or equivalent                                                                                             | Svelte             |
| Markup model                            | Declarative templates; this UI has 15 `{#if}` and 11 `{#each}` blocks                                                 | JSX expressions                                                                                                                                  | Svelte for this UI |
| TypeScript strictness in markup         | svelte-check, looser than JSX                                                                                         | TS-first JSX, stricter inside markup                                                                                                             | Solid              |
| Switching cost in this repo             | --                                                                                                                    | 19 components, 19 scoped style blocks, conventions, docs, configs, and the `../../upstreams/svelte` reference clones would all change            | Svelte (stay)      |

Verdict: Solid fits the Bun-native kit better (single-toolchain coverage of UI files), but Svelte fits this app's markup-and-scoped-styles style and current investment better. The kit gap is bounded -- svelte-check closes diagnostics today and upstream oven-sh/bun#45163/#46518 would close the lint gap natively -- while a switch would rewrite 19 components and their styles for a performance wash. Keep Svelte; revisit if the upstream lint work lands or the component count grows large enough that template ergonomics stop mattering.

## Svelte

### Components and mounting

- 19 `.svelte` files, all under `src/client/ui/`: MainLayout, Toolbar, StatusBar, MessageBox, ImagesList, ImagesTree, TreeView, PackProperties, PackResults, SheetSplitter, SpritesPlayer, TextureView, TabStrip, InspectorSection, InspectorField, PanelSplitter, ProcessingShader, EditCustomExporter, OldBrowserBlocker.
- Client-only SPA, no SvelteKit. `src/client/index.ts` imports `mount`/`unmount` from `svelte` and mounts `MainLayout` into `#root` as early as the DOM allows (immediately when `readyState` is past `loading`, otherwise on `DOMContentLoaded`).
- `tsconfig.json` includes `src/**/*.svelte`; `dist/`, `node_modules` are excluded (reference clones live at farm-level `../../upstreams/`).

### Runes usage (Svelte 5)

- `$state` in 10 of 19 components, `$props` in 9, `bind:this` in 10, `$derived` in 5, `$effect` in 3.
- No legacy patterns anywhere: no `on:` directives, no `createEventDispatcher`, no `export let` (probed). Event handling uses standard attributes (`onclick`, `oninput`) plus callback props.
- No `.svelte.ts` shared rune modules exist yet; shared state lives in the APP singleton and the Observer bus (below), component state in component-local runes.
- `{#each}` blocks use stable keys (`tab.id`, `node.type`, item paths) with one exception: the packed-result list in `PackResults.svelte` keys by index `(ix)`; its items are stateless canvases in a non-reorderable list, so the index key stays within the stable-key rule's scope.
- Refs are read after mount (`bind:this` + `$effect`/handlers), and Observer subscriptions, listeners, and timers are cleaned up on teardown.

### Configuration and build integration

- `svelte.config.js` is minimal: `vitePreprocess({ script: true })` from the Vite plugin. svelte-check is pinned to this root config.
- `vite.config.ts` wires the plugin with `configFile` pointing at the root config and `emitCss: false` (the plugin default is true; with false, component styles are not emitted as virtual CSS files for Vite to process).
- Vite root and `publicDir` are `src/client/resources/`; a `transformIndexHtml` step swaps the `static/js/index.js` placeholder in `index.html` for the module entry and rewrites `static/` asset URLs. The build emits `static/js/index.js` plus hashed chunks and assets into `dist/`.
- `PLATFORM` is a build-time define (`"web"`); `process.env.NODE_ENV` is set from the Vite mode.
- `events` and `timers` are aliased to `events/events.js` and `timers-browserify` so `xml2js`'s Node built-ins work in the browser bundle.
- Dev server: `127.0.0.1:4000`, `strictPort`.

### Diagnostics and tooling around Svelte

- Two-track checking: `bun check -i` covers `.ts`/`.js`; `svelte-check --workspace . --tsconfig tsconfig.json --config svelte.config.js --fail-on-warnings` is the gate for `.svelte` files. Both run in `bun run typecheck`.
- `bun lint` 1.5.0 has no native Svelte rules and skips `.svelte` files in directory runs (upstream oven-sh/bun#45163, #46518; #46518 is an unmerged experimental draft). Documented in `bunfig.toml`; lint coverage is `.ts`/`.js` only, now run type-aware with `--max-warnings=0`.
- `bun fmt` excludes `src/**/*.svelte` because formatting can change rendered whitespace; templates are validated with svelte-check instead.
- No `contentMappers`/`@sveltejs/ts-content-mapper`: `bun check --runExternalCode` is not used. On Bun 1.5.0 that path crashes when Node is not on PATH (upstream #39747).
- Accessibility is taken seriously: `TabStrip.svelte` implements the ARIA tabs pattern (tablist, tabs with roving tabindex, arrow-key navigation, automatic activation), and the `PackResults.svelte` pane is its `tabpanel` with `tabindex="0"` and an Escape keydown mirroring click-to-clear-selection. svelte-check reports 0 errors and 0 warnings.

### Reference clones

- `../../upstreams/svelte` and `../../upstreams/vite-plugin-svelte` are pinned, read-only reference clones at farm level (git repos at fixed commits). Never edit, build, or commit them.

## State and events

- `APP` (`src/client/APP.ts`, accessed via `APP.i`) is the packing/export orchestration singleton; `Observer` (`src/client/Observer.ts`) is an eventemitter3 5.0.4 bus with named `GLOBAL_EVENT` constants. These two are the contracts: component-local runes do not replace them implicitly.

## Runtime dependencies

| Package                          | Installed     | Use                                                                                                               |
| -------------------------------- | ------------- | ----------------------------------------------------------------------------------------------------------------- |
| mustache + @jvitela/mustache-wax | 4.2.0 + 1.0.4 | Exporter templates (`.mst` files loaded on demand via `GET()` and cached on the exporter definition; not bundled) |
| jszip                            | 3.10.2        | Zip export assembly                                                                                               |
| file-saver                       | 2.0.5         | Download triggering                                                                                               |
| plist, xml2js                    | 5.2.2, 0.6.2  | Sheet descriptor splitter formats                                                                                 |
| maxrects-packer                  | 2.7.3         | Packing engine behind the packer registry                                                                         |
| events, timers-browserify        | 3.3.0, 2.0.12 | Browser shims for xml2js Node built-ins                                                                           |
| eventemitter3                    | 5.0.4         | Observer bus                                                                                                      |

Packers, exporters, filters, and splitters each register through an `index.ts` with a `getXByType()` lookup and a default list export.

## CLI

- `bun run build:cli` AOT-compiles `src/cli/index.ts` to `dist/ftp(.exe)` with `bun compile`.
- The CLI shims browser APIs (for example `document.createElement("canvas")`) so unmodified client code (`Trimmer`, `TextureRenderer`, `PackProcessor`) runs headlessly. PNG encoding uses `node:zlib`; the JPEG decoder is vendored in `src/cli/vendor/` (update from upstream, not inline).

## Testing and gates

- `bun run test` runs `bun test test/`; reference clones live at farm-level `../../upstreams/`, outside the repo, so bare `bun test` no longer picks them up.
- Tests are logic-level (exporter snapshot tests, splitter answer-once regression tests for XML split and UIKit check); no DOM-probe automation ships in the repo -- UI validation is svelte-check plus manual probes.
- `bun run check` is the full gate: Bun typecheck (`-i`) + svelte-check (`--fail-on-warnings`) + `bun lint --type-aware --max-warnings=0` + `bun fmt --check` + tests. The pre-push hook (shared from farm-level `../../scripts/hooks/`) and CI (on every push) run it.
