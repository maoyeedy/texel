// The "Unity" format. Ids, GUIDs and the file text are what Unity itself computes and reads; a change to any
// expected value here breaks the references in users' projects.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { getExporterByType as cliExporter, renderExporter } from "../src/cli/exporter.ts";
import { exportFileNames, fileLine } from "../src/client/exporters/fileNames.ts";
import { getExporterByType, startExporter } from "../src/client/exporters/index.ts";
import { spriteName } from "../src/client/exporters/prepare.ts";
import { internalId, nameClash, quote, sheetGuid, spriteId, unityMeta, xxh64, type IOldSheet } from "../src/client/exporters/unity.ts";
import { applyOptionsDefaults, prependsFolder, removesExtension } from "../src/client/ui/packOptions.ts";
import type { IPackedRect, IPackOptions } from "../src/client/types.ts";
import { pngBytes, sprite } from "./helpers.ts";

test.each([
  ["hero_01", 39975317511296694n, "6b65b08e6550e8000800000000000000"],
  ["a_1", -807609689785687374n, "2b2292b144bcac4f0800000000000000"],
  ["b/2 x", 3315663027329079499n, "bc898dac4f9930e20800000000000000"],
  ["\u4e2d\u6587", -7768017473311883475n, "d2fb736c345723490800000000000000"],
])("the ids of sprite %j are the ones Unity gives that name", (name, id, guid) => {
  expect(internalId(name)).toBe(id);
  expect(spriteId(id)).toBe(guid);
});

test("the hash is XXH64 at every length around its block sizes", () => {
  for (let n = 0; n < 100; n++) {
    const bytes = Uint8Array.from({ length: n }, (_, i) => (i * 37 + n) & 255);
    expect(xxh64(bytes)).toBe(BigInt(Bun.hash.xxHash64(bytes)));
  }
});

test.each([
  ["hero", "edceeffcb60d0329032ca2c3a90265fe"],
  ["texture", "8be6f57ec18e5a65544855166b5c1d0c"],
  ["hero-0", "55339778169d60dd9eaa145863451786"],
])("the file GUID of sheet %s comes from that name alone", (name, guid) => {
  expect(sheetGuid(name)).toBe(guid);
});

test.each([
  [`it's: "q"`, `"it's: \\"q\\""`],
  ["x\\y", '"x\\\\y"'],
  ["a\nb", '"a\\u000Ab"'],
  ["\u4e2d", '"\\u4E2D"'],
  ["\ud83d\ude00", '"\\U0001F600"'],
])("the name %j is quoted for YAML", (name, quoted) => {
  expect(quote(name)).toBe(quoted);
});

// Page and CLI build a sprite's name here; Unity's sprite id is a hash of it.
test.each([
  { options: {}, name: "b 2.v1.png" },
  { options: { removeFileExtension: true }, name: "b 2.v1" },
  { options: { prependFolderName: true }, name: "ui/icons/b 2.v1.png" },
  { options: { prependFolderName: true, removeFileExtension: true }, name: "ui/icons/b 2.v1" },
])("with $options the sprite of ui/icons/b 2.v1.png is named $name", ({ options, name }) => {
  expect(spriteName("ui/icons/b 2.v1.png", options)).toBe(name);
});

/** A 40x30 image whose art is 25x23 at 3,5, packed at 1,3. */
function rect(file: string, x = 1, y = 3): IPackedRect {
  return { name: file, file, frame: { x, y, w: 25, h: 23 }, spriteSourceSize: { x: 3, y: 5, w: 25, h: 23 }, sourceSize: { w: 40, h: 30 }, rotated: false, trimmed: true };
}

const OPTIONS: IPackOptions = { imageName: "hero", imageFile: "hero.png", textureFormat: "png", imageWidth: 140, imageHeight: 27, removeFileExtension: true };

const HERO = `fileFormatVersion: 2
guid: edceeffcb60d0329032ca2c3a90265fe
TextureImporter:
  serializedVersion: 13
  mipmaps:
    enableMipMap: 0
  textureSettings:
    serializedVersion: 2
    filterMode: 1
    wrapU: 1
    wrapV: 1
    wrapW: 1
  spriteMode: 2
  spritePixelsToUnits: 100
  alphaIsTransparency: 1
  textureType: 8
  platformSettings:
  - serializedVersion: 3
    buildTarget: DefaultTexturePlatform
    maxTextureSize: 2048
    textureFormat: -1
    textureCompression: 1
  spriteSheet:
    serializedVersion: 2
    sprites:
    - serializedVersion: 2
      name: "hero_01"
      rect:
        serializedVersion: 2
        x: 1
        y: 1
        width: 25
        height: 23
      alignment: 9
      pivot: {x: 0.68, y: 0.5652174}
      border: {x: 0, y: 0, z: 0, w: 0}
      spriteID: 6b65b08e6550e8000800000000000000
      internalID: 39975317511296694
    nameFileIdTable:
      "hero_01": 39975317511296694
`;

test("the whole .meta of a trimmed sprite has its rect from the bottom and the pivot of the untrimmed image", () => {
  expect(unityMeta([rect("hero_01.png")], OPTIONS).text).toBe(HERO);
});

test("Export Scale, Pixels Per Unit, Filter Mode and a large sheet reach the importer settings", () => {
  const text = unityMeta([rect("a.png")], { ...OPTIONS, scale: 0.5, pixelsPerUnit: 32, filterMode: "Point", imageWidth: 3000 }).text;
  expect(text).toContain("  spritePixelsToUnits: 16\n");
  expect(text).toContain("    filterMode: 0\n");
  expect(text).toContain("    maxTextureSize: 4096\n");
});

test("a frame that ends past a scaled sheet is cut at its edge", () => {
  const text = unityMeta([rect("a.png")], { ...OPTIONS, imageWidth: 25, imageHeight: 25 }).text;
  expect(text).toContain("        x: 1\n        y: 0\n        width: 24\n        height: 22\n");
});

test("page and CLI give the same bytes", async () => {
  const options = { ...OPTIONS, pixelsPerUnit: 16, filterMode: "Point" };
  const page = await startExporter(getExporterByType("Unity")!, [rect("a.png"), rect("b.png", 40, 3)], options);
  expect(renderExporter(cliExporter("Unity")!, [rect("a.png"), rect("b.png", 40, 3)], options)).toBe(page);
});

/** HERO as a user left it in Unity: other settings, and the lines a full file has around the parts that are replaced. */
const EDITED = HERO.replace("filterMode: 1", "filterMode: 0")
  .replace("  spriteMode: 2\n", "  userData: mine\n  spriteMode: 2\n")
  .replace("    sprites:\n", "  internalIDToNameTable:\n  - first:\n      213: 7\n    second: old\n  spriteSheet2: 0\n    sprites:\n")
  .replace("    nameFileIdTable:\n", "    outline: []\n    nameFileIdTable:\n")
  .concat("  mipmapLimitGroupName:\n  assetBundleName: keep\n");

test.each(["\n", "\r\n"])("a second export over a sliced sheet replaces the sprites and no other byte (line end %j)", (eol) => {
  const meta = EDITED.replaceAll("\n", eol);
  const next = unityMeta([rect("t.png")], { ...OPTIONS, imageWidth: 3000 }, { meta, png: { width: 140, height: 27 } });
  const expected = EDITED.replace("maxTextureSize: 2048", "maxTextureSize: 4096")
    .replaceAll('"hero_01"', '"t"')
    .replace("6b65b08e6550e8000800000000000000", spriteId(internalId("t")))
    .replaceAll("39975317511296694", String(internalId("t")))
    .replace("  internalIDToNameTable:\n  - first:\n      213: 7\n    second: old\n", "  internalIDToNameTable: []\n")
    .replaceAll("\n", eol);
  expect(next).toEqual({ text: expected, kept: true });
});

test.each([
  { png: undefined, cap: 2048, size: 3000, result: 2048 },
  { png: { width: 3000, height: 20 }, cap: 1024, size: 3000, result: 1024 },
  { png: { width: 900, height: 20 }, cap: 1024, size: 3000, result: 4096 },
  { png: { width: 900, height: 20 }, cap: 1024, size: 1000, result: 1024 },
])("max size $cap with old PNG $png and a new side of $size is $result", ({ png, cap, size, result }) => {
  const meta = HERO.replace("maxTextureSize: 2048", `maxTextureSize: ${cap}`);
  expect(unityMeta([rect("a.png")], { ...OPTIONS, imageWidth: size }, { meta, png }).text).toContain(`maxTextureSize: ${result}\n`);
});

test.each([
  ["a single sprite", HERO.replace("spriteMode: 2", "spriteMode: 1")],
  ["a plain texture", HERO.replace("textureType: 8", "textureType: 0")],
  ["another importer", "fileFormatVersion: 2\nguid: edceeffcb60d0329032ca2c3a90265fe\nDefaultImporter:\n  userData:\n"],
])("the .meta of %s keeps its GUID only", (_what, meta) => {
  const guid = "1".repeat(32);
  const next = unityMeta([rect("hero_01.png")], OPTIONS, { meta: meta.replace(/edceeffc\w+/, guid) });
  expect(next).toEqual({ text: HERO.replace(/edceeffc\w+/, guid), kept: false });
});

test.each([
  ["no guid line", HERO.replace(/guid: .*\n/, "")],
  ["a short guid", HERO.replace(/guid: .*\n/, "guid: 12\n")],
  ["a merge conflict", HERO.replace("TextureImporter:", "<<<<<<< HEAD\nTextureImporter:")],
  ["an empty file", ""],
  ["a sheet cut off before its name table", HERO.slice(0, HERO.indexOf("    nameFileIdTable:"))],
  ["a file cut off before the sprite mode", HERO.slice(0, HERO.indexOf("  spriteMode:"))],
])("a .meta with %s stops the export", (_what, meta) => {
  const old: IOldSheet = { meta };
  expect(() => unityMeta([rect("a.png")], OPTIONS, old)).toThrow("Can't read hero.png.meta");
});

test("two sprites of one name in a sheet stop the export", () => {
  expect(() => unityMeta([rect("a.png"), rect("a.jpg")], OPTIONS)).toThrow("Can't export");
});

test.each([
  { files: ["x/a.png", "y/a.png"], options: {}, folders: true, extensions: false },
  { files: ["x/a.png", "y/a.png"], options: { prependFolderName: true }, folders: null, extensions: null },
  { files: ["a.png", "a.jpg"], options: { removeFileExtension: true }, folders: false, extensions: true },
  { files: ["x/a.png", "y/a.png", "b.png", "b.jpg"], options: { removeFileExtension: true }, folders: false, extensions: false },
])("equal names among $files offer folder names only where that makes all differ", ({ files, options, folders, extensions }) => {
  const clash = nameClash(
    files.map((file) => rect(file)),
    options,
  );
  expect([clash?.folders ?? null, clash?.extensions ?? null]).toEqual([folders, extensions]);
});

test.each([
  { fileExt: "meta", format: "png", sheets: 1, line: "hero.png.meta" },
  { fileExt: "meta", format: "png", sheets: 3, line: "hero-0..2.png.meta" },
  { fileExt: "json", format: "png", sheets: 3, line: "hero-0..2.json" },
])("$sheets sheets of $fileExt data are listed as $line", ({ fileExt, format, sheets, line }) => {
  expect(fileLine(exportFileNames("hero", format, fileExt, sheets).data)).toBe(line);
});

test("Unity alone removes file extensions by default, and the two choices are kept apart", () => {
  const defaults = applyOptionsDefaults(null);
  expect([removesExtension(defaults, "Unity"), removesExtension(defaults, "JSON (hash)")]).toEqual([true, false]);
  expect(removesExtension({ ...defaults, unityRemoveFileExtension: false, removeFileExtension: true }, "Unity")).toBe(false);
});

// The page names a dropped folder's files "folder/a.png" and the command, which reads one folder, "a.png".
test("with default settings the page and the command name a folder's sprites alike and write the same .meta", async () => {
  const defaults = applyOptionsDefaults(null);
  const naming = { removeFileExtension: removesExtension(defaults, "Unity"), prependFolderName: prependsFolder(defaults, "Unity") };
  const page = await startExporter(getExporterByType("Unity")!, [rect("art/a.png"), rect("art/b.png", 40, 3)], { ...OPTIONS, ...naming });
  const command = renderExporter(cliExporter("Unity")!, [rect("a.png"), rect("b.png", 40, 3)], OPTIONS);
  expect(page).toContain('name: "a"\n');
  expect(page).toBe(command);
  expect(prependsFolder(defaults, "JSON (hash)")).toBe(true);
});

test.each([0, -5, Number.NaN, Infinity, "abc"])("a stored Pixels Per Unit of %p becomes 100", (value) => {
  expect(applyOptionsDefaults({ pixelsPerUnit: value as number }).pixelsPerUnit).toBe(100);
});

test.each(["Unity3D", "TexturePacker (.tpsheet)"])("%s still writes the .tpsheet", (name) => {
  expect(cliExporter(name)!.fileExt).toBe("tpsheet");
});

test("a new user's format stays JSON (hash)", () => {
  expect(applyOptionsDefaults(null).exporter).toBe("JSON (hash)");
});

const cli = join(import.meta.dir, "../src/cli/index.ts");
let root: string;

beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), "texel-unity-"));
  mkdirSync(join(root, "art"));
  writeFileSync(join(root, "art/a.png"), pngBytes(sprite(8, 8)));
});

afterAll(() => rmSync(root, { recursive: true, force: true }));

function run(...args: string[]): { exitCode: number | null; stderr: string } {
  const child = Bun.spawnSync([process.execPath, cli, ...args], { cwd: root, timeout: 10_000 });
  return { exitCode: child.exitCode, stderr: child.stderr.toString() };
}

test("the CLI writes hero.png.meta and keeps its settings at the next export", () => {
  expect(run("art", "out", "-x", "Unity", "-n", "hero", "--pixels-per-unit", "16")).toEqual({ exitCode: 0, stderr: "" });
  const file = join(root, "out/hero.png.meta");
  const first = readFileSync(file, "utf8");
  expect(first).toContain('name: "a"\n');
  expect(first).toContain("spritePixelsToUnits: 16\n");

  const edited = first.replace(/guid: .*/, `guid: ${"2".repeat(32)}`).replaceAll("\n", "\r\n");
  writeFileSync(file, edited);
  expect(run("art", "out", "-x", "Unity", "-n", "hero")).toEqual({ exitCode: 0, stderr: "" });
  expect(readFileSync(file, "utf8")).toBe(edited);
});

test("--keep-extensions keeps them in Unity sprite names", () => {
  expect(run("art", "kept", "-x", "Unity", "--keep-extensions")).toEqual({ exitCode: 0, stderr: "" });
  expect(readFileSync(join(root, "kept/texture.png.meta"), "utf8")).toContain('name: "a.png"\n');
});

test("a .meta that cannot be read stops the CLI with nothing written", () => {
  mkdirSync(join(root, "bad"));
  writeFileSync(join(root, "bad/texture.png.meta"), "not a meta");
  const { exitCode, stderr } = run("art", "bad", "-x", "Unity");
  expect(exitCode).toBe(1);
  expect(stderr).toContain("Can't read texture.png.meta");
  expect(readdirSync(join(root, "bad"))).toEqual(["texture.png.meta"]);
  expect(readFileSync(join(root, "bad/texture.png.meta"), "utf8")).toBe("not a meta");
});

test.each([
  ["--pixels-per-unit", "0"],
  ["--pixels-per-unit", "-1"],
  ["--pixels-per-unit", "12px"],
  ["--filter-mode", "Trilinear"],
])("%s %s is refused and writes nothing", (option, value) => {
  const { exitCode, stderr } = run("art", "refused", "-x", "Unity", option, value);
  expect(exitCode).toBe(1);
  expect(stderr).toContain(option);
  expect(existsSync(join(root, "refused"))).toBe(false);
});

// A system may hand out the same file name composed (U+00E9) or decomposed (e, U+0301).
test("one name in composed and decomposed form gives the same sprite name, id and file GUID", () => {
  const meta = (form: string) => unityMeta([rect(`${form}.png`)], { ...OPTIONS, imageName: form, imageFile: "s.png" }).text;
  expect(meta("e\u0301")).toBe(meta("\u00e9"));
  expect(meta("\u00e9")).toContain('name: "\\u00E9"\n');
  expect(sheetGuid("e\u0301")).toBe(sheetGuid("\u00e9"));
  expect(nameClash([rect("e\u0301.png"), rect("\u00e9.png")], { removeFileExtension: true })).not.toBeNull();
});

test.each([
  { files: ["y/a.png", "x/a.png"], named: "x/a.png and y/a.png" },
  { files: ["a.png", "a.jpg", "a.gif"], named: "a.gif, a.jpg and a.png" },
  { files: ["x/a", "y/a", "x/b", "y/b", "x/c", "y/c"], named: "x/a and y/a; x/b and y/b; x/c and y/c" },
  { files: ["x/a", "y/a", "x/b", "y/b", "x/c", "y/c", "x/d", "y/d", "x/e", "y/e"], named: "x/a and y/a; x/b and y/b; x/c and y/c; and 2 more" },
])("a name clash of $files names the files", ({ files, named }) => {
  const clash = nameClash(
    files.map((name) => rect(name)),
    { removeFileExtension: true },
  );
  expect(clash!.message).toBe(`Can't export, equal sprite names: ${named}.`);
});

test.each([
  { type: "Unity", target: "hero.png.meta" },
  { type: "Unity", target: "hero.png" },
  { type: "JSON (hash)", target: "hero.json" },
])("a read-only $target stops the $type export with nothing changed", ({ type, target }) => {
  const out = join(root, `locked-${target}`);
  const args = ["-x", type, "-n", "hero"];
  expect(run("art", out, ...args)).toEqual({ exitCode: 0, stderr: "" });
  const files = () => readdirSync(out).map((name) => [name, readFileSync(join(out, name), "base64")]);
  const before = files();
  chmodSync(join(out, target), 0o444);
  const { exitCode, stderr } = run("art", out, ...args, "--scale", "2");
  chmodSync(join(out, target), 0o644);
  expect(exitCode).toBe(1);
  expect(stderr).toContain(`Can't write ${target}`);
  expect(stderr).not.toMatch(/^\s+at /m);
  expect(files()).toEqual(before);
});
