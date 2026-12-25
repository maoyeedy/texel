import { expect, test } from "bun:test";
import { droppedFiles, sortSources } from "../src/client/utils/addSources.ts";

const file = (name: string, type: string = ""): File => new File(["x"], name, { type });

test("a drop or folder keeps images and ZIPs apart and names what it skips", () => {
  const sources = sortSources([
    { file: file("a.png", "image/png"), path: "art/a.png" },
    { file: file("pack.ZIP"), path: "pack.ZIP" },
    { file: file("old.rar"), path: "old.rar" },
    { file: file("notes.txt", "text/plain"), path: "art/notes.txt" },
    { file: file(".DS_Store"), path: "art/.DS_Store" },
  ]);
  expect(sources.images.map((source) => source.path)).toEqual(["art/a.png"]);
  expect(sources.zips.map((zip) => zip.name)).toEqual(["pack.ZIP"]);
  expect(sources.skipped).toEqual(["old.rar", "art/notes.txt"]);
});

test("a dropped folder gives every file under it, with its path", async () => {
  const leaf = (name: string): unknown => ({ isFile: true, isDirectory: false, name, file: (done: (f: File) => void) => done(file(name)) });
  // A directory reader hands out its entries in batches and ends with an empty one.
  const folder = (name: string, batches: unknown[][]): unknown => ({
    isFile: false,
    isDirectory: true,
    name,
    createReader: () => ({ readEntries: (done: (entries: unknown[]) => void) => done(batches.shift() ?? []) }),
  });
  const root = folder("art", [[leaf("a.png")], [folder("sub", [[leaf("b.png")]])]]);
  const item = (entry: unknown, loose: File | null = null): DataTransferItem => ({ webkitGetAsEntry: () => entry, getAsFile: () => loose }) as unknown as DataTransferItem;
  // The last one has no entry on disk, as a drag from another page.
  const found = await droppedFiles([item(root), item(leaf("c.png")), item(null, file("d.png"))]);
  expect(found.map((source) => source.path)).toEqual(["art/a.png", "art/sub/b.png", "c.png", "d.png"]);
});
