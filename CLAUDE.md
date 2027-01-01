# texel

Texture atlas packer: a static web page (Svelte 5 + Vite) and the `texel` command, on npm as `texel-cli` (the npm package holds only the command). Started from free-tex-packer (MIT), not a fork; it does not track upstream.

Shared farm context: [../../CLAUDE.md](../../CLAUDE.md) and [../../scope.md](../../scope.md) -- stack contract, gate, layout convention, upstreams, shared tooling. This file holds repo-specific rules.

## Commands

- `bun run dev` -- Vite dev server with Svelte HMR at http://127.0.0.1:4000
- `bun run build` -- production bundle to `dist/` with Vite + bundle analysis
- `bun run build:cli` -- compile CLI to native executable at `dist/texel(.exe)`; `bun run build` empties `dist/`, so compile the CLI after it
- `bun run build:npm` -- the npm package's files in `dist-cli/`: the CLI bundled for plain Node, and the licences of the code in it
- `bun run check` -- full gate: Bun typecheck + svelte-check + type-aware lint + fmt + test; lint and svelte-check fail on warnings; pre-push and CI run this gate
- `bun run typecheck` -- run both Bun typecheck and svelte-check; required for `.svelte` files
- `bun run test` -- run repo tests only (scoped to `test/`; reference clones live at farm-level `../../upstream/`, so bare `bun test` is safe)
- `bun test test/exporters.test.ts` -- narrowest test (exporter snapshot tests)

Always pass `--no-script` to direct `bun check`/`bun lint`/`bun fmt` calls; the package.json scripts shadow the built-ins.

## Architecture

- Keep `src/client/APP.ts` and `src/client/Observer.ts` as the packing/export and event contracts unless a separate state migration is planned. Component-local runes do not replace the Observer bus implicitly.
- A UI-only redesign leaves `APP.ts`, `Observer.ts`, `PackProcessor.ts`, `packers/`, `exporters/`, `filters/`, `splitters/`, `utils/TextureRenderer.ts`, `utils/Trimmer.ts` and `src/cli/` unchanged.
- `src/client/index.ts` is the Svelte mount/unmount entry; `src/client/PackProcessor.ts` is the packing orchestration shared with the CLI; `src/client/utils/` holds storage, loaders, trimming and texture rendering.
- Use `.svelte.ts` modules for shared rune state; export a class, object, or getter rather than reassigned top-level state.
- Read `bind:this` refs only after mount (in `$effect` or event handlers); clean up Observer subscriptions, listeners, and timers with `onDestroy` or effect teardown.
- Register Observer subscriptions during component initialization when child mounting can emit events; remove them during teardown.
- Use standard event attributes such as `onclick` and `oninput`, plus callback props; do not introduce legacy `on:` directives or `createEventDispatcher`.
- Preserve uncontrolled input commit timing. Do not replace existing ref/defaultValue flows with `bind:value` without a behavior probe.
- Use stable, unique keys for stateful or reorderable `{#each}` lists; an index key does not preserve item identity.
- `src/client/platform/index.ts` re-exports from `./web/` -- the platform abstraction layer. Add new platform methods here, not in callers.
- `PLATFORM` is a build-time define (`"web"`) set in `vite.config.ts`. Use `declare const PLATFORM: string` (in a module script for `.svelte` files) to read it.
- `vite.config.ts` shims `events` and `timers-browserify` for the Node built-ins `xml2js` uses.
- Keep `svelte-check` pinned to the root `svelte.config.js` and scope test scripts to `test/`.
- Svelte templates are excluded from `bun fmt` (formatting can change rendered whitespace); validate them with `svelte-check` and review warnings rather than suppressing them.
- `APP` (src/client/APP.ts) is the main singleton; access via `APP.i`.
- Packers, exporters, filters, splitters each have an `index.ts` with a `getXByType()` lookup and a default list export. New implementations register in that list.
- Exporter templates are `.mst` files loaded on demand via `GET()` and cached on the exporter definition -- they are not bundled.
- The CLI (`src/cli/`) shims browser APIs so unmodified client code runs headlessly under `bun compile` -- do not remove the shims.

## Conventions

Farm-wide conventions (ASCII, Conventional Commits, strict TypeScript, stack
roles, gate) live in ../../CLAUDE.md and ../../scope.md; this section holds
texel-specific rules and deviations.

- Use `.ts` extensions in TypeScript import specifiers and `.svelte` for component imports (required by `allowImportingTsExtensions` and the Svelte plugin).
- Style rules `prefer-template`, `no-non-null-assertion`, `no-explicit-any` are deliberately off in `bunfig.toml` -- do not "fix" them.
- TypeScript 7 farm-wide: `tsconfig.json` carries a `contentMappers` entry (`@sveltejs/ts-content-mapper`) so `.svelte` imports resolve; `bun check` needs `--runExternalCode` for it (already in the `typecheck` script). `src/svelte.d.ts` is the ambient `*.svelte` fallback for tools that cannot execute mappers (`bun lint --type-aware` has no such flag) -- do not delete it.
- The page is web only: no desktop shell. Add platform methods under `src/client/platform/`.
- Preserve canvas rotation, trimming, hit-testing, selection, localStorage keys, and exporter template loading unless a separately tested behavior change is intended.
- Run `bun run build` after changing Vite, the HTML shell, static paths, or client dependencies; run `bun run build:cli` after changing shared client logic or CLI inputs.
- Validate UI behavior with browser probes; a green unit-test run does not prove canvas, event timing, persistence, or layout parity.

## Do not edit

- `dist/` -- build output, regenerated by `bun run build`.
- `test/__snapshots__/` -- generated by `bun test`; update via test run, not by hand.
- `src/client/resources/` -- static assets and HTML shell; do not change casually. An approved UI redesign must update the shell, global CSS, Vite path handling, and DOM probes together.
- `src/cli/vendor/` -- vendored third-party code with its own license; update from upstream, not inline.

## Git hooks

- Pre-commit: lints and formats staged files; fails closed on lint or format errors, fails open when bun is absent.
- Pre-push: runs `bun run check`, including svelte-check. Fail open when bun is absent.
- Hooks are shared at farm level: sources in `../../scripts/hooks/`, installed into `.git/hooks/` by `../../scripts/install-hooks.ts`.

## CI/CD

- `.github/workflows/ci.yml` -- `check` runs install, `bun run check`, build, and CLI compile on PRs targeting `main`, not on pushes, and before each release workflow (both also run as dry runs on manual start and on PRs that touch them); `.github/workflows/deploy.yml` builds and publishes GitHub Pages on pushes to `main`; `.github/workflows/release.yml` attaches the built page as `texel-<tag>.zip` to a published GitHub release; `.github/workflows/npm-publish.yml` publishes `texel-cli` when a release is created (steps: `~/.claude/docs/npm.md`).

## Planned work

Open work is in [../../docs/todo.md](../../docs/todo.md).
