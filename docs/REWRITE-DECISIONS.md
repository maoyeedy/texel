# Rewrite Decisions -- texel

A full rewrite of [free-tex-packer](https://github.com/odrick/free-tex-packer), not a fork. The current web UI uses Svelte 5 + Vite; Bun remains the script runner, logic test runner, TS linter/formatter, and CLI compiler. Electron is removed and the license remains MIT.

## Current decisions

| Area          | Decision                                           | Contract                                                                                          |
| ------------- | -------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Repository    | Fresh rewrite with no upstream tracking            | Keep packing and export behavior independent of the original UI implementation                    |
| Runtime       | Bun                                                | Run scripts, tests, lint/format, and `bun compile` through Bun                                    |
| UI            | Svelte 5 runes with client-only mounting           | Use Vite and `@sveltejs/vite-plugin-svelte`; do not add SvelteKit for this SPA                    |
| Build and dev | Vite                                               | Preserve the HTML shell, static asset URLs, and `static/js/index.js` output contract              |
| State         | `APP` singleton plus `Observer` event bus          | Preserve event names, payloads, debounce timing, and live canvas payloads during UI work          |
| Type checking | Strict TypeScript with Bun and svelte-check        | Treat `.svelte` diagnostics as part of the required gate                                          |
| Tests         | `bun:test` plus browser DOM probes                 | Unit tests cover logic; UI changes also need interaction, canvas, persistence, and console probes |
| Desktop       | Web-only                                           | Do not reintroduce Electron dependencies into the client or CLI                                   |
| CLI           | AOT compile from `src/cli/index.ts`                | Keep framework-independent client logic reusable by the CLI                                       |
| Platform      | `src/client/platform/index.ts` re-exports `./web/` | Add platform methods at the abstraction layer, not in callers                                     |

## Current architecture

```text
src/
  cli/                     Headless CLI, canvas shims, PNG/JPEG codecs
  client/
    index.ts               Svelte mount/unmount entry
    APP.ts                 Pack/export orchestration singleton
    Observer.ts            Global event names and eventemitter3 bus
    PackProcessor.ts       Packing orchestration shared with CLI
    packers/               Packing implementations and lookup registry
    exporters/             Export definitions, formatters, template loading
    filters/               Image filters and lookup registry
    splitters/             Sheet splitters and lookup registry
    platform/              Web platform abstraction
    ui/                    Svelte components and shared UI types
    utils/                 Storage, loaders, trimming, texture rendering
    resources/             HTML shell, global CSS, templates, static images
scripts/
  build.ts                 Vite production build and bundle reporting
  dev.ts                   Vite development server with HMR
test/
  exporters.test.ts        Exporter snapshot tests
vite.config.ts             Svelte plugin, HTML transform, aliases, defines
svelte.config.js           Root preprocessing configuration for svelte-check
```

## UI work contracts

- Keep `APP.ts`, `Observer.ts`, packers, exporters, filters, splitters, `TextureRenderer`, `Trimmer`, and `src/cli/` unchanged during a UI-only redesign.
- Preserve canvas rotation, trimming, hit-testing, selection, input commit timing, localStorage keys, and exporter template loading unless a separately tested behavior change is intended.
- Keep global CSS and static asset paths synchronized with the HTML shell and Vite config; do not edit generated `dist/` output.
- Use runes for component-local state, but do not silently replace the existing Observer contracts with a new global store.
- Validate Svelte template edits with `svelte-check` and DOM probes because formatting can alter whitespace text nodes.

## Initial decisions retained as history

The first pass used React and Bun's built-in bundler/server. Those choices were superseded by Svelte 5 and Vite when the UI needed component tooling and HMR; they are not current architecture.

| Initial decision                   | Current status                                   |
| ---------------------------------- | ------------------------------------------------ |
| Fresh repository instead of a fork | Still current                                    |
| Bun runtime and `bun:test`         | Still current                                    |
| Strict TypeScript                  | Still current; svelte-check added for components |
| React class components             | Superseded by Svelte 5 components                |
| `Bun.build` production bundling    | Superseded by Vite build                         |
| `Bun.serve` development server     | Superseded by Vite dev server with HMR           |
| Electron removal                   | Still current                                    |
| `bun compile` CLI                  | Still current                                    |
| Web platform abstraction           | Still current                                    |

## Verification contract

- Run `bun run check` after source, tooling, or documentation-command changes.
- Run `bun run build` after changing Vite, the HTML shell, static paths, or client dependencies.
- Run `bun run build:cli` after changing shared client logic or CLI inputs.
- Use browser probes for UI behavior; a green unit-test run does not prove canvas, event timing, persistence, or layout parity.
- Record current measurements in a task report rather than in this decision record so the document does not become a stale dashboard.
