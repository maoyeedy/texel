# Usage

## Unity

- Put the PNG and its `.png.meta` into `Assets/`. No package is needed.
- Exporting again under the same name keeps references to the sprites. The command also keeps the import settings you changed in Unity; the page's ZIP resets them.
- Padding or extrude keeps neighbor sprites from bleeding in with Bilinear filtering.

## Command line

Build it from a checkout (needs [Bun](https://bun.sh) 1.5):

```shell
git clone https://github.com/maoyeedy/texel
cd texel
bun install
bun run build:cli
./dist/texel my-sprites out
```

`./dist/texel --help` lists the options.

- It reads the PNG and JPEG files directly in the input folder, not in subfolders.
- It exits with 1 when it fails.

## Sheet size

- A sheet is at most 16384 px on a side, also with no limit.
- A sheet that would be mostly empty, or long and thin, is made smaller and squarer, except with **Fixed Size** or `OptimalPacker`.

## Your own data format

See [custom-format.md](custom-format.md).
