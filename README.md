# Texel

Packs sprites into atlases for Unity and other engines.

![Texel with 27 sample sprites packed into one sheet](docs/images/screenshot.png)

## Start

Open <https://maoyeedy.github.io/texel/>, drop your sprites, folders or ZIPs on the list, choose a **Data Format** and press **Export ZIP**.

To pack a folder from a script, build the `texel` command (needs [Bun](https://bun.sh) 1.5):

```sh
git clone https://github.com/maoyeedy/texel
cd texel
bun install
bun run build:cli
./dist/texel my-sprites out
```

That writes `out/texture.png` and `out/texture.png.meta`, a Unity sprite sheet.

## What it does

- Packs PNG, JPG and GIF files, folders of them, or the images in a ZIP, into one or more sheets, with rotation, trim,
  padding and extrude.
- Makes a sheet that would be mostly empty, or long and thin, smaller and squarer (not with **Fixed Size** or
  `OptimalPacker`).
- Removes the selected sprites with `Delete`. `Ctrl+Z` takes back removals, newest first, and **Reset** of the settings until
  you change one.
- Writes a sliced Unity sprite sheet (a PNG and its `.meta`, no package needed), data for Godot, Phaser, PixiJS, cocos2d,
  Spine, Unreal Engine, Starling, CSS, plain JSON and XML, or your own [Mustache template](docs/custom-format.md).
- Shows the sheets before you export, and plays selected sprites as an animation.
- Says which sprite does not fit, and offers a size that works.
- Cuts an existing sheet back into separate images with **Split Sheet**.

## Options

`texel <input-dir> <output-dir> [options]`. Long options also take `--option=value`.

| Option                      | Meaning                                                      | Default       |
| --------------------------- | ------------------------------------------------------------ | ------------- |
| `-w`, `--width <px>`        | max sheet width, 0 = no limit, up to 16384                   | 2048          |
| `-h`, `--height <px>`       | max sheet height, 0 = no limit, up to 16384                  | 2048          |
| `-p`, `--padding <px>`      | space between sprites                                        | 0             |
| `-e`, `--extrude <px>`      | repeat the edge pixels                                       | 0             |
| `-x`, `--exporter <type>`   | data format, on the page too                                 | `Unity`       |
| `-f`, `--format <fmt>`      | texture format, only `png`                                   | `png`         |
| `-n`, `--name <name>`       | texture base name                                            | `texture`     |
| `--scale <factor>`          | scale the output sheets                                      | 1             |
| `--packer <type>`           | `MaxRectsBin`, `MaxRectsPacker` or `OptimalPacker`           | `MaxRectsBin` |
| `--packer-method <id>`      | method of the packer                                         | its first     |
| `--trim`, `--no-trim`       | trim transparent borders                                     | on            |
| `--rotate`, `--no-rotate`   | allow 90-degree rotation; Unity has none                     | on            |
| `--alpha-threshold <0-255>` | alpha threshold for trimming                                 | 0             |
| `--pot`                     | power-of-two sheets; the max size rounds down (1500 -> 1024) | off           |
| `--fixed-size`              | keep the max size as the sheet size                          | off           |
| `--no-identical`            | pack identical sprites separately                            |               |
| `--base64`                  | put the sheet inside the data file                           | off           |
| `--strip-extensions`        | remove file extensions from sprite names                     | on for Unity  |
| `--keep-extensions`         | keep file extensions in sprite names                         |               |
| `--pixels-per-unit <n>`     | Unity: sprite pixels in one unit, at scale 1                 | 100           |
| `--filter-mode <mode>`      | Unity: `Bilinear` or `Point`                                 | `Bilinear`    |
| `--list-exporters`          | list the data formats                                        |               |
| `--help`                    | show the help                                                |               |

## Good to know

- A sheet is at most 16384 px on a side, also with no limit.
- Your images stay on your PC: the page packs them in the browser. It remembers your settings, not your sprites.
- **Unity**: put the PNG and its `.png.meta` into `Assets/`. Padding or extrude keeps neighbor sprites from bleeding in with
  Bilinear filtering.
- Exporting again keeps references to the sprites. The command keeps the import settings you changed in Unity; the page's
  ZIP resets them.
- The command reads the PNG and JPEG files directly in the input folder, not in subfolders. It exits with 1 when it fails.

## Development

```sh
bun install
bun run dev
bun run check
```

The custom data format is described in [docs/custom-format.md](docs/custom-format.md).

## Name

A texel is a texture element, the pixel of a texture map. Texel is also a Dutch island that looks like a patchwork of packed parcels.

## License

Open source under [MIT](LICENSE.md), based on free-tex-packer by Alexander Norinchak. Not affiliated with Unity Technologies.
