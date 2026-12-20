# Handoff Plan -- free-tex-packer-bun

Status: rewrite complete, all gates green. This document is the staging plan for the next session.

## Current state

- 61 TypeScript files, 0 type errors
- 45/45 tests passing
- 541 KB web bundle builds cleanly
- 76.5 MB AOT native executable compiles and runs
- Electron fully removed, web-only
- 29 lint warnings remain (style suggestions, non-blocking)

## Staged plan

### Stage 1: Quick wins (small effort, high value)

- [ ] **Project persistence** -- Implement `platform/web/Project.ts` using `localStorage` or `IndexedDB`. Currently a stub. Users lose all work on page reload. Reference: original `platform/electron/Project.js` for the data model.
- [ ] **TinyPNG via browser fetch** -- Implement `platform/web/Tinifyer.ts` to call TinyPNG API directly with `fetch` and a user-supplied API key. Currently a no-op stub. Reference: original `platform/electron/Tinifyer.js` + `electron/main.js` tinify handler.
- [ ] **Clean up 29 lint warnings** -- Run `bun lint --no-script --all` and fix each warning. Most are `prefer-spread`, `prefer-template`, and similar style suggestions.
- [ ] **Git hooks** -- Add pre-commit (lint + fmt on staged) and pre-push (full `bun run check`). Fail open when bun is absent. Reference: `~/.agents/skills/bun-ts-adopt/references/bunfig-and-hooks.md`.

### Stage 2: Web platform improvements (medium effort)

- [ ] **File System Access API** -- Add directory read/write using `showDirectoryPicker` and `showSaveFilePicker`. Chromium-only, but recovers most of the Electron file workflow. Guard with feature detection and fall back to current behavior.
- [ ] **CI pipeline** -- GitHub Actions workflow running `bun install --frozen-lockfile` + `bun run check` on every push. Pin Bun version.
- [ ] **Web app deployment** -- Configure GitHub Pages or similar for the `dist/` output. Update `package.json` `webApp` field.

### Stage 3: CLI completion (large effort)

- [ ] **Native image decoding for AOT** -- The CLI skeleton at `src/cli/index.ts` cannot read image dimensions or render to canvas under `bun compile` AOT. Options:
  - Use a pure-TS PNG/JPEG decoder (e.g., `upng-js`, `jpeg-js`) that works without native bindings
  - Use `Bun.file()` + manual header parsing for dimension detection
  - Accept that full CLI packing may not be feasible under AOT and keep the web app as primary
- [ ] **CLI argument parsing** -- Complete the argument parser in `src/cli/index.ts` to match the original `free-tex-packer-cli` interface.
- [ ] **CLI packing pipeline** -- Wire up PackProcessor + exporters for headless operation.

### Stage 4: Polish (ongoing)

- [ ] **Accessibility audit** -- Keyboard navigation, focus management, ARIA labels on all 14 UI components.
- [ ] **Performance profiling** -- Measure packing performance vs original; AOT compiler should help typed code.
- [ ] **Documentation** -- Inline TSDoc comments on public APIs; update README with any new features.
- [ ] **Design system** -- Create `DESIGN.md` from the actual CSS tokens in `src/client/resources/static/css/`.

## Key files for the next session

| File                                  | Purpose                                             |
| ------------------------------------- | --------------------------------------------------- |
| `src/client/platform/web/Project.ts`  | Stub -- needs persistence implementation            |
| `src/client/platform/web/Tinifyer.ts` | Stub -- needs TinyPNG fetch implementation          |
| `src/cli/index.ts`                    | Skeleton -- needs image decoding + packing pipeline |
| `src/client/types.ts`                 | Shared interfaces -- extend as needed               |
| `REWRITE-DECISIONS.md`                | Full decision record from the rewrite               |
| `report.html`                         | Visual summary page                                 |

## Commands

```sh
bun install          # install deps
bun run dev          # dev server at http://127.0.0.1:4000
bun run build        # production build to dist/
bun run check        # typecheck + lint + fmt + test
bun test test/       # tests only
bun run build:cli    # AOT compile CLI to dist/ftp(.exe)
```

## Context for the next agent

- Original repo: `E:\Repos\free-tex-packer` (read-only reference)
- Rewrite repo: `E:\Repos\free-tex-packer-bun` (this project)
- The rewrite used 8 parallel builder agents; each verified with `bun check --no-script`
- Packers and splitters were differentially tested against original JS (0 failures)
- The `PLATFORM` global is defined at build time as `"web"` by `scripts/build.ts` and `scripts/dev.ts`
- Electron-specific code was fully removed; `platform/index.ts` re-exports from `./web/`
