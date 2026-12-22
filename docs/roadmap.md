# Roadmap

Planning doc for texel: a Bun-native rewrite of free-tex-packer, not a fork;
web-only (Electron removed), MIT license. Layout convention: ../../scope.md,
"Member layout".

## Now

- Branch `feat/unity-editor-ui-redesign`. The stage-0 prune pass is done:
  the UI is dark-only (theme toggle, `[data-theme="light"]` CSS blocks and
  the dead light/dark token mirrors in `tokens.ts` removed, commit cce7087).
- The farm redesign sessions 1-3 are pending; the UI redesign is blocked on
  them. Pointer: ../../design-handoff.md.

## Decisions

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

## Shipped

- Initial rewrite pass: fresh repository with no upstream tracking, Bun
  runtime with `bun:test`, strict TypeScript, `bun compile` CLI from
  `src/cli/index.ts`, web platform abstraction, Electron removed. The first
  UI pass used React class components with `Bun.build`/`Bun.serve`.
- UI stack switch: React, `Bun.build` and `Bun.serve` were superseded by
  Svelte 5 + Vite when the UI needed component tooling and HMR; svelte-check
  was added for `.svelte` diagnostics and SvelteKit was rejected for this
  SPA.

## Open

- UI redesign via the farm redesign sessions (../../design-handoff.md):
  starts when sessions 1-3 deliver the preset, prototypes and shared kit.
