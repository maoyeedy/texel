# Texel

Packs sprites into sprite sheets for Unity and other engines, in the browser or from the command line.

![Texel with 27 sample sprites packed into one sheet](docs/images/screenshot.png)

## Start

**Web app:** <https://maoyeedy.github.io/texel/>. Drop your sprites on it and press **Save to Folder...** or **Export ZIP**; nothing to install.

**Save to Folder...** keeps the import settings you changed in Unity, and works in Chrome and Edge only.

It also cuts a sheet back into images, and writes data for Godot, Phaser, PixiJS, Spine, Unreal Engine and more.

Your images stay on your PC, unless you turn on **Tinify**, which sends the sheet to TinyPNG.

**Command line**, for build scripts and CI:

```shell
npx texel-cli my-sprites out
```

All options and details: [`docs/usage.md`](docs/usage.md).

## Development

See [`docs/DEVELOPMENT.md`](docs/DEVELOPMENT.md).

<sub>Based on free-tex-packer by Alexander Norinchak. Not affiliated with Unity Technologies.</sub>
