# Usage

## Unity

- Put the PNG and its `.png.meta` into `Assets/`. No package is needed.
- Exporting again under the same name keeps references to the sprites. The command and the page's **Save to Folder...** also keep the import settings you changed in Unity; unpacking the page's ZIP over the old files resets them.
- **Save to Folder...** needs a browser that lets a page write files, such as Chrome or Edge. Pick the folder that holds the old sheet. It asks before it replaces anything that is not an earlier sheet.
- Padding or extrude keeps neighbor sprites from bleeding in with Bilinear filtering.

## Command line

With [Node.js](https://nodejs.org) 22 or later, or [Bun](https://bun.sh):

```shell
npx texel-cli my-sprites out
```

`npx texel-cli --help` lists the options. To keep the `texel` command: `npm install -g texel-cli`.

- It reads the PNG and JPEG files directly in the input folder, not in subfolders.
- It replaces a sheet of the same name in the output folder.
- It exits with 1 when it fails.
- `-h` shows the help since 2.0.1. It was the sheet height before: use `--height`.

## Sheet size

- A sheet is at most 16384 px on a side, also with no limit.
- A sheet that would be mostly empty, or long and thin, is made smaller and squarer, except with **Fixed Size** or `OptimalPacker`.

## Your own data format

See [custom-format.md](custom-format.md).
