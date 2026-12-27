// Saving into a folder: what happens to each file, and that the page writes the .meta that the command writes.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { installDomShim } from "../src/cli/canvas.ts";
import APP from "../src/client/APP.ts";
import { Observer, GLOBAL_EVENT } from "../src/client/Observer.ts";
import { getExporterByType } from "../src/client/exporters/index.ts";
import { failedText, planFiles, savedText, type ISheetFiles } from "../src/client/exporters/folderPlan.ts";
import { getPackerByType } from "../src/client/packers/index.ts";
import type { IFileSystemDirectoryHandle } from "../src/client/platform/web/FileSystem.ts";
import { readOldSheet } from "../src/client/exporters/unity.ts";
import { createStatusSlot } from "../src/client/ui/statusSlot.ts";
import { applyOptionsDefaults } from "../src/client/ui/packOptions.ts";
import { imageMap, pngBytes, sprite } from "./helpers.ts";

const hero = (kept: boolean) => ({ image: "hero.png", data: "hero.png.meta", kept });
const json = { image: "hero.png", data: "hero.json", kept: false };
const two = [0, 1].map((ix) => ({ image: `hero-${ix}.png`, data: `hero-${ix}.png.meta`, kept: false }));

const PLANS: { name: string; sheets: ISheetFiles[]; found: string[]; unity: boolean; actions: string[] }[] = [
  { name: "an empty folder", sheets: [hero(false)], found: [], unity: true, actions: ["new", "new"] },
  { name: "an earlier sheet", sheets: [hero(true)], found: ["hero.png", "hero.png.meta"], unity: true, actions: ["replace", "replace"] },
  { name: "a plain picture in Unity", sheets: [hero(false)], found: ["hero.png", "hero.png.meta"], unity: true, actions: ["ask", "ask"] },
  { name: "a picture without its .meta", sheets: [hero(false)], found: ["hero.png"], unity: true, actions: ["ask", "new"] },
  { name: "a sheet's .meta without its picture", sheets: [hero(true)], found: ["hero.png.meta"], unity: true, actions: ["new", "ask"] },
  { name: "an earlier JSON sheet", sheets: [json], found: ["hero.png", "hero.json"], unity: false, actions: ["replace", "replace"] },
  { name: "a JSON file without a picture", sheets: [json], found: ["hero.json"], unity: false, actions: ["new", "ask"] },
  { name: "one sheet that became two", sheets: two, found: ["hero.png", "hero.png.meta"], unity: true, actions: ["new", "new", "new", "new"] },
  {
    name: "two sheets, one of them earlier",
    sheets: [{ ...two[0], kept: true }, two[1]],
    found: ["hero-0.png", "hero-0.png.meta", "hero-1.png"],
    unity: true,
    actions: ["replace", "replace", "ask", "new"],
  },
];

test.each(PLANS)("$name: $actions", ({ sheets, found, unity, actions }) => {
  expect(planFiles(sheets, new Set(found), unity).map((file) => file.action as string)).toEqual(actions);
});

const REPLACED = planFiles([hero(true)], new Set(["hero.png", "hero.png.meta"]), true);

test("the result names the folder, what was replaced, and that the import settings were kept", () => {
  const text = savedText("Sprites", REPLACED, [hero(true)], true);
  for (const part of ["Sprites", "Replaced: hero.png and hero.png.meta", "Import settings made in Unity were kept: hero.png"]) expect(text).toContain(part);
  expect(text).not.toContain("New:");
});

test("the status bar does not repeat a result as an error", () => {
  let shown: string | null = null;
  const slot = createStatusSlot((status) => (shown = status?.text ?? null));
  Observer.emit(GLOBAL_EVENT.SHOW_MESSAGE, "Saved", null, "Export Saved");
  expect(shown).toBeNull();
  Observer.emit(GLOBAL_EVENT.SHOW_MESSAGE, "No access", null, "Could Not Save Template");
  slot.dispose();
  expect(shown as string | null).toBe("No access");
});

test("an incomplete export names what is new and what is still old", () => {
  const text = failedText("Sprites", REPLACED, ["hero.png"], { name: "hero.png.meta", reason: "It is locked." });
  for (const part of ["incomplete", "Already new: hero.png.", "Still the old one: hero.png.meta."]) expect(text).toContain(part);
});

const later =
  <A extends unknown[], R>(run: (...args: A) => R) =>
  (...args: A): Promise<R> =>
    Promise.resolve().then(() => run(...args));

/** A folder in memory that, like the browser, shows new content only once a file is closed. */
function folder(files: Map<string, Uint8Array>, locked?: { name: string; at: "open" | "write" | "close" }): IFileSystemDirectoryHandle {
  const fail = (name: string, at: string): void => {
    if (locked?.name === name && locked.at === at) throw new DOMException("It is locked.", "NoModificationAllowedError");
  };
  const fileHandle = (name: string) => ({
    kind: "file",
    name,
    getFile: later(() => new File([new Uint8Array(files.get(name)!)], name)),
    createWritable: later(() => {
      fail(name, "open");
      let next = new Uint8Array();
      return {
        write: later((data: string | Uint8Array) => {
          fail(name, "write");
          next = new Uint8Array(typeof data === "string" ? new TextEncoder().encode(data) : data);
        }),
        close: later(() => {
          fail(name, "close");
          files.set(name, next);
        }),
        abort: later(() => {}),
      };
    }),
  });
  return {
    kind: "directory",
    name: "Sprites",
    getFileHandle: later((name: string, options?: { create?: boolean }) => {
      if (!files.has(name)) {
        if (!options?.create) throw new DOMException("There is none.", "NotFoundError");
        files.set(name, new Uint8Array());
      }
      return fileHandle(name);
    }),
    removeEntry: later((name: string) => void files.delete(name)),
  } as unknown as IFileSystemDirectoryHandle;
}

let root: string;
let app: APP;
let messages: string[] = [];

beforeAll(() => {
  installDomShim();
  root = mkdtempSync(join(tmpdir(), "texel-folder-"));
  app = new APP();
  Observer.on(GLOBAL_EVENT.SHOW_MESSAGE, (message: unknown) => void messages.push(String(message)));
});

afterAll(() => {
  Observer.removeAllListeners();
  APP.i = null;
  rmSync(root, { recursive: true, force: true });
});

const ART = { "a.png": sprite(8, 8), "b.png": sprite(40, 30, { left: 3, top: 5 }, 1) };

function command(images: (keyof typeof ART)[], out: string): void {
  const art = mkdtempSync(join(root, "art-"));
  for (const name of images) writeFileSync(join(art, name), pngBytes(ART[name]));
  const child = Bun.spawnSync([process.execPath, join(import.meta.dir, "../src/cli/index.ts"), art, out, "-n", "hero"], { timeout: 10_000 });
  expect({ exitCode: child.exitCode, stderr: child.stderr.toString() }).toEqual({ exitCode: 0, stderr: "" });
}

/** The page with its default settings, as its form hands them on. */
async function page(images: (keyof typeof ART)[], dir: IFileSystemDirectoryHandle): Promise<string[]> {
  const options = applyOptionsDefaults({ textureName: "hero" });
  app.packOptions = { ...options, alphaThreshold: 0, exporter: getExporterByType("Unity")!, packer: getPackerByType(options.packer)!, removeFileExtension: true, prependFolderName: false };
  app.images = imageMap(Object.fromEntries(images.map((name) => [name, ART[name]])));
  app.doPack();
  messages = [];
  await app.doSave(dir);
  return messages;
}

test.each([
  { name: "no old files", edit: null },
  {
    name: "compression and Pixels Per Unit set in Unity",
    edit: (meta: string) => meta.replace("textureCompression: 1", "textureCompression: 0").replace("spritePixelsToUnits: 100", "spritePixelsToUnits: 32"),
  },
  { name: "a max size that held the old picture only", edit: (meta: string) => meta.replace("maxTextureSize: 2048", "maxTextureSize: 32") },
  { name: "Windows line ends", edit: (meta: string) => meta.replaceAll("\n", "\r\n") },
])("page and command write the same .meta over $name", async ({ edit }) => {
  const out = mkdtempSync(join(root, "out-"));
  const files = new Map<string, Uint8Array>();
  if (edit) {
    command(["a.png"], out);
    const old = edit(readFileSync(join(out, "hero.png.meta"), "utf8")).replace(/guid: \w+/, `guid: ${"3".repeat(32)}`);
    writeFileSync(join(out, "hero.png.meta"), old);
    for (const name of ["hero.png", "hero.png.meta"]) files.set(name, new Uint8Array(readFileSync(join(out, name))));
  }
  command(["a.png", "b.png"], out);
  const said = await page(["a.png", "b.png"], folder(files));
  const meta = new TextDecoder().decode(files.get("hero.png.meta"));
  expect(meta).toBe(readFileSync(join(out, "hero.png.meta"), "utf8"));
  expect(meta).toContain('name: "b"');
  expect(meta.includes("3".repeat(32))).toBe(edit !== null);
  expect(said).toHaveLength(1);
  expect(said[0].includes("were kept")).toBe(edit !== null);
});

test.each([
  { name: "a PNG header", tag: "IHDR", png: { width: 300, height: 70 } },
  { name: "bytes that are no PNG", tag: "JUNK", png: undefined },
])("the old picture's size comes from $name", ({ tag, png }) => {
  const image = new Uint8Array(24);
  image.set(new TextEncoder().encode(tag), 12);
  new DataView(image.buffer).setUint32(16, 300);
  new DataView(image.buffer).setUint32(20, 70);
  expect(readOldSheet("hero.png", new TextEncoder().encode("guid: 1"), image)).toEqual({ meta: "guid: 1", png });
});

const LOCKS: { at: "open" | "write" | "close"; old: boolean; changed: string[] }[] = [
  { at: "open", old: true, changed: [] },
  { at: "open", old: false, changed: [] },
  { at: "write", old: true, changed: [] },
  { at: "write", old: false, changed: [] },
  { at: "close", old: true, changed: ["hero.png.meta"] },
  { at: "close", old: false, changed: ["hero.png.meta"] },
];

test.each(LOCKS)("a picture that is locked at its $at, with old files: $old, leaves $changed new and nothing half made", async ({ at, old, changed }) => {
  const out = join(root, "lock");
  mkdirSync(out, { recursive: true });
  command(["a.png"], out);
  const files = new Map<string, Uint8Array>();
  if (old) for (const name of ["hero.png", "hero.png.meta"]) files.set(name, new Uint8Array(readFileSync(join(out, name))));
  const before = new Map(files);
  const said = await page(["a.png", "b.png"], folder(files, { name: "hero.png", at }));
  const touched = [...files].filter(([name, bytes]) => before.get(name) !== bytes).map(([name]) => name);
  expect(touched).toEqual(changed);
  expect(files.has("hero.png")).toBe(old);
  expect(said[0]).toContain(changed.length ? "incomplete" : "Nothing was changed");
});

test.each(["hero.png", "hero.png.meta"])("saving again after %s was locked still raises the max size", async (name) => {
  const out = mkdtempSync(join(root, "retry-"));
  command(["a.png"], out);
  const files = new Map<string, Uint8Array>();
  files.set("hero.png", new Uint8Array(readFileSync(join(out, "hero.png"))));
  files.set("hero.png.meta", new TextEncoder().encode(readFileSync(join(out, "hero.png.meta"), "utf8").replace("maxTextureSize: 2048", "maxTextureSize: 32")));
  await page(["a.png", "b.png"], folder(files, { name, at: "close" }));
  await page(["a.png", "b.png"], folder(files));
  expect(new TextDecoder().decode(files.get("hero.png.meta"))).not.toContain("maxTextureSize: 32\n");
});
