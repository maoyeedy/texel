# Rewrite Decisions -- texel

A full rewrite of [free-tex-packer](https://github.com/odrick/free-tex-packer) v0.6.7, originally to Bun 1.5 + TypeScript + React 19. The web UI now uses Svelte + Vite; the decisions below are kept as initial rewrite history. Not a fork -- fresh git init, no upstream tracking, MIT license preserved.

## Initial key decisions

| Decision                 | Choice                                                     | Why                                                                                                                 |
| ------------------------ | ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| **Fork vs fresh repo**   | Fresh `git init` at `E:\Repos\texel`                       | Clean break from upstream; no accidental PR affordances; can add upstream remote later if needed                    |
| **Runtime**              | Bun 1.5+ (from Node.js + Webpack + Babel)                  | Native TS, bundler, test runner, linter, formatter -- one tool replaces five                                        |
| **Language**             | TypeScript strict (TS 7.1 via `bun check`)                 | Type safety for the packing algorithms; AOT compiler uses types for faster code                                     |
| **UI framework**         | React 19 (from React 16.8)                                 | `createRoot` instead of `ReactDOM.render`; `createRef` instead of string refs; modern concurrent features available |
| **Build system**         | `bun build` via `scripts/build.ts` (from Webpack 5)        | Zero-config bundling; no babel-loader, no copy-webpack-plugin                                                       |
| **Dev server**           | `Bun.serve` via `scripts/dev.ts` (from webpack-dev-server) | Built-in, no extra dependency                                                                                       |
| **Tests**                | `bun:test` (from `node:test`)                              | Compatible API, faster, integrated with Bun toolchain                                                               |
| **Desktop**              | Electron **removed** -- web-only                           | User decision; simplifies stack, removes 9 platform files + electron/ directory                                     |
| **CLI**                  | `bun compile` AOT target at `src/cli/index.ts`             | Demonstrates Bun 1.5 AOT compilation; native standalone executable (76.5 MB)                                        |
| **Platform abstraction** | `src/client/platform/index.ts` re-exports from `./web/`    | Keeps the abstraction layer for potential future platforms; Electron impl deleted                                   |

## What was lost by removing Electron

| Capability                   | Electron had                                                   | Web has now                                         | Impact                                                     |
| ---------------------------- | -------------------------------------------------------------- | --------------------------------------------------- | ---------------------------------------------------------- |
| **Folder watching**          | `chokidar` watches image folders, auto-reloads on disk changes | None -- files loaded once via `<input>`/drag-drop   | **High** -- users must re-add files after external changes |
| **Direct disk read**         | Reads images from absolute paths, no re-upload each session    | Browser File API -- user re-picks files every visit | **High** -- workflow friction                              |
| **Direct disk write**        | Writes exported files straight into a chosen directory         | ZIP download via `file-saver` + `jszip`             | **Medium** -- extra unzip step                             |
| **Project save/load**        | `.ftpp` files on disk with recent projects menu                | No persistence at all (`Project.ts` is a stub)      | **High** -- work lost on page reload                       |
| **TinyPNG compression**      | Calls TinyPNG API from main process with stored key            | No-op stub (`Tinifyer.ts` returns image unchanged)  | **Low** -- could be added via browser `fetch`              |
| **Native menus**             | OS-level File/Edit/Tools menus with keyboard shortcuts         | None                                                | **Low** -- HTML/CSS menu bar possible                      |
| **Auto-updater**             | `electron-updater` checks for new releases                     | N/A (web is always latest)                          | **None**                                                   |
| **`.ftpp` file association** | Double-click project file to open                              | N/A                                                 | **Low**                                                    |

### What could be recovered on the web

- **TinyPNG**: call their HTTP API directly from browser with `fetch` + user-supplied key
- **Project persistence**: `localStorage`/`IndexedDB` or File System Access API (`showSaveFilePicker`)
- **Direct disk write**: File System Access API (`showSaveFilePicker`) -- Chromium only
- **Folder access**: File System Access API (`showDirectoryPicker`) -- Chromium only, no true file watcher

## Initial architecture

```
src/
  cli/index.ts              CLI entry (bun compile AOT target, skeleton)
  client/
    index.ts                Web entry point (React 19 createRoot)
    APP.ts                  Main singleton (images, packOptions, packResult)
    PackProcessor.ts        Packing orchestration (trim, detect identical, multi-packer)
    Observer.ts             Global event bus (eventemitter3)
    types.ts                Shared interfaces (IPackedRect, IPackOptions, etc.)
    math/Rect.ts            Rectangle geometry
    packers/                Packer, MaxRectsBin, MaxRectsPacker, OptimalPacker
    exporters/              Mustache template engine + 15 export formats
    filters/                Filter, Grayscale, Mask
    splitters/              Grid, JsonArray, JsonHash, Spine, UIKit, XML
    platform/
      index.ts              Re-exports from ./web/
      web/                  Controller, Downloader, FileSystem, Project, Tinifyer (stubs)
    ui/                     14 React 19 components (.tsx)
    utils/                  I18, Storage, ajax, Trimmer, TextureRenderer, loaders
    resources/              Static assets (templates, localization, css, images)
scripts/
  build.ts                  Production build (bun build + copy assets)
  dev.ts                    Dev server (Bun.serve on :4000)
test/
  exporters.test.ts         Snapshot tests for all exporter templates
  locales.test.ts           Localization consistency checks
```

## Initial verification results

| Gate                           | Result                                    |
| ------------------------------ | ----------------------------------------- |
| `bun check --no-script`        | 0 errors in 61 files                      |
| `bun lint --no-script`         | 0 errors, 29 warnings (style suggestions) |
| `bun fmt --no-script --check`  | All 74 files formatted                    |
| `bun test test/`               | 45 pass, 0 fail (2355 assertions)         |
| `bun run build`                | 541 KB bundle + 2037 KB sourcemap         |
| `bun compile src/cli/index.ts` | 76.5 MB native executable, runs correctly |

## Initial builders used

8 parallel builder agents across 2 waves:

- Wave 1 (6 builders): core-utils, packers, exporters-filters, splitters, image-utils, platform-core
- Wave 2 (2 builders): ui (14 components), entry-tests (entry point + 2 test files)

Each builder verified with `bun check --no-script` before reporting. Packers and splitters builders also ran differential runtime tests against the original JS (103 and 34 checks respectively, 0 failures).
