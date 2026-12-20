# Free Texture Packer (Bun)

A Bun-native rewrite of [free-tex-packer](https://github.com/odrick/free-tex-packer) -- a free online texture packer that creates sprite sheets for games and websites.

This is a full rewrite, not a fork. It does not track upstream and is not intended for contributing back. The original MIT license is preserved in `LICENSE.md`.

## What changed from the original

- **Runtime**: Node.js + Webpack + Babel -> **Bun 1.5+** (native TypeScript, bundler, test runner, linter, formatter)
- **Language**: JavaScript (ES2015+) -> **TypeScript** (strict mode, TypeScript 7)
- **UI framework**: React 16 -> **React 19** (createRoot, createRef, no string refs)
- **Build system**: Webpack 5 -> **bun build** (scripts/build.ts)
- **Dev server**: webpack-dev-server -> **Bun.serve** (scripts/dev.ts)
- **Tests**: node:test -> **bun:test**
- **Desktop**: Electron **removed** -- web-only
- **CLI**: New `bun compile` AOT target (src/cli/index.ts) -- native standalone executable

## Features

- Sprite sheet packing with rotation, trimming, multipacking
- Multiple packing algorithms (MaxRectsBin, MaxRectsPacker, Optimal)
- Export formats: JSON (hash/array), XML, CSS, pixi.js, Godot, Phaser, cocos2d, Spine, Starling, UIKit, Unity3D, UnrealEngine, Egret2D, custom mustache templates
- Sheet splitting tool (Grid, JSON, XML, UIKit, Spine formats)
- Image filters (grayscale, mask)
- ZIP archive loading
- 5 languages (en, es, uk, zh-cn, de)
- Custom exporter templates with mustache

## Requirements

- [Bun](https://bun.com) >= 1.5.0

## Quick start

```sh
bun install
bun run dev        # dev server at http://127.0.0.1:4000
bun run build      # production build to dist/
bun test           # run tests
bun run check      # typecheck + lint + fmt + test
```

## Scripts

| Command             | Description                                              |
| ------------------- | -------------------------------------------------------- |
| `bun run dev`       | Start dev server with HMR at http://127.0.0.1:4000       |
| `bun run build`     | Bundle web app to `dist/`                                |
| `bun run build:cli` | Compile CLI to native executable via `bun compile` (AOT) |
| `bun run check`     | Run all gates: typecheck + lint + fmt + test             |
| `bun run typecheck` | TypeScript type check only                               |
| `bun run lint`      | Lint only                                                |
| `bun run fmt`       | Format code                                              |
| `bun test`          | Run tests                                                |

## Project structure

```
src/
  cli/
    index.ts          CLI entry point (bun compile AOT target)
  client/
    index.ts          Web app entry point
    APP.ts            Main application singleton
    PackProcessor.ts  Packing orchestration
    Observer.ts       Event emitter (global event bus)
    SelectedItems.ts  Selection state pool
    types.ts          Shared TypeScript interfaces
    math/
      Rect.ts         Rectangle geometry
    packers/          Packing algorithms
      Packer.ts       Abstract base
      MaxRectsBin.ts  MaxRects bin packer
      MaxRectsPacker.ts  maxrects-packer engine wrapper
      OptimalPacker.ts   Multi-algorithm optimizer
    exporters/        Export format generators
      index.ts        Exporter engine (mustache templates)
      formatters.ts   Template helper functions
      list.json       Exporter definitions
    filters/          Image filters (grayscale, mask)
    splitters/        Sheet splitting (Grid, JSON, XML, UIKit, Spine)
    platform/
      index.ts        Platform abstraction (web-only)
      web/            Web platform implementation
    ui/               React 19 components (.tsx)
    utils/            I18, Storage, ajax, loaders, Trimmer, TextureRenderer
    resources/        Static assets (templates, localization, css, images)
scripts/
  build.ts            Production build script
  dev.ts              Development server
test/
  exporters.test.ts   Exporter template snapshot tests
  locales.test.ts     Localization consistency tests
  __snapshots__/      Expected exporter outputs
```

## Custom templates

Export templates use [mustache](https://mustache.github.io/). Three objects are passed to the template:

- **rects** (Array): list of sprites to export
- **config** (Object): current export configuration
- **appInfo** (Object): application info (displayName, version, url)

See the original README for the full template data reference -- it is unchanged.

## CLI (AOT compiled)

```sh
bun run build:cli    # produces dist/ftp(.exe)
./dist/ftp --help
```

The CLI is currently a skeleton demonstrating the `bun compile` AOT pipeline. Full CLI packing requires native image decoding which is not yet implemented. The web app remains the primary interface.

## License

MIT -- see `LICENSE.md`. Original copyright (c) 2015 Alexander Norinchak preserved.
