import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import JSZip from "jszip";
import { installDomShim } from "../src/cli/canvas.ts";
import APP from "../src/client/APP.ts";
import { GLOBAL_EVENT, Observer } from "../src/client/Observer.ts";
import type { IImageMap } from "../src/client/types.ts";
import { loadSources, type ISource } from "../src/client/utils/addSources.ts";
import LocalImagesLoader from "../src/client/utils/LocalImagesLoader.ts";
import ZipLoader from "../src/client/utils/ZipLoader.ts";
import { findNameClashes, mergeImages } from "../src/client/utils/mergeImages.ts";

/** Browser stand-ins: an image that is "complete" but has no size unless its content is "good...". */
class FakeImage {
  complete = true;
  naturalWidth = 0;
  _src = "";
  get src(): string {
    return this._src;
  }
  set src(value: string) {
    this._src = value;
    this.naturalWidth = atob(value.split(",")[1]).startsWith("good") ? 8 : 0;
  }
}

class FakeFileReader {
  onload: ((e: unknown) => void) | null = null;
  onerror: (() => void) | null = null;
  readAsDataURL(file: { name: string; type: string; content: string | null }): void {
    queueMicrotask(() => {
      if (file.content === null) this.onerror?.();
      else this.onload?.({ target: { result: `data:${file.type};base64,${btoa(file.content)}` } });
    });
  }
}

const globals = globalThis as unknown as Record<string, unknown>;
const originals = { Image: globals.Image, FileReader: globals.FileReader };
let messages: string[] = [];
const onMessage = (message: string): void => {
  messages.push(message);
};

beforeAll(() => {
  installDomShim();
  Object.assign(globals, { Image: FakeImage, FileReader: FakeFileReader });
  Observer.on(GLOBAL_EVENT.SHOW_MESSAGE, onMessage);
});

afterAll(() => {
  Object.assign(globals, originals);
  Observer.off(GLOBAL_EVENT.SHOW_MESSAGE, onMessage);
});

function loadFiles(files: { name: string; content: string | null }[]): Promise<Record<string, { _base64?: string }>> {
  messages = [];
  const input = files.map((file) => ({ ...file, type: "image/png" })) as unknown as File[];
  return new Promise((resolve) => new LocalImagesLoader().load(input, null, resolve));
}

describe("an image that cannot be read is skipped and named, the rest is loaded", () => {
  test("files", async () => {
    const loaded = await loadFiles([
      { name: "bad.png", content: "text" },
      { name: "gone.png", content: null },
      { name: "ok.png", content: "good" },
    ]);
    expect(Object.keys(loaded)).toEqual(["ok.png"]);
    expect(messages).toHaveLength(1);
    expect(messages[0]).toContain("bad.png");
    expect(messages[0]).toContain("gone.png");
  });

  test("ZIP, also with a damaged entry", async () => {
    messages = [];
    const zip = new JSZip();
    zip.file("bad.png", "text");
    zip.file("damaged.png", "good, but damaged below");
    zip.file("ok.png", "good");
    const bytes = await zip.generateAsync({ type: "uint8array", compression: "STORE" });
    // JSZip checks the CRC of an entry only when asked, so damage the compression method instead.
    const text = Buffer.from(bytes).toString("latin1");
    const localHeader = text.indexOf("damaged.png") - 30;
    const centralHeader = text.lastIndexOf("damaged.png") - 46;
    bytes[localHeader + 8] = 8;
    bytes[centralHeader + 10] = 8;

    const loaded = await new Promise<IImageMap>((resolve) => new ZipLoader().load(bytes, null, resolve));
    expect(Object.keys(loaded)).toEqual(["ok.png"]);
    expect(messages).toHaveLength(1);
    expect(messages[0]).toContain("bad.png");
    expect(messages[0]).toContain("damaged.png");
  });
});

test("one notice names the skipped files and the broken images of a drop", async () => {
  messages = [];
  const source = (name: string, content: string): ISource => ({ file: { name, type: "image/png", content } as unknown as File, path: name });
  const loaded = await loadSources([source("old.rar", "x"), source("bad.png", "text"), source("ok.png", "good")], ["locked.png"]);
  expect(Object.keys(loaded)).toEqual(["ok.png"]);
  expect(messages).toEqual(["Skipped, not an image or ZIP: old.rar. Skipped, could not be read: locked.png. Skipped, not a readable image: bad.png."]);
});

test("a failure while packing hides the processing overlay and is reported", () => {
  messages = [];
  let hidden = 0;
  const onHide = (): void => {
    hidden++;
  };
  Observer.on(GLOBAL_EVENT.HIDE_SHADER, onHide);
  const app = new APP();
  app.packOptions = { width: 64, height: 64, allowTrim: true };
  const image = {
    height: 8,
    get width(): number {
      throw new Error("no pixels");
    },
  };
  app.images = { "a.png": image } as unknown as IImageMap;
  // The preview reports it; a dialog would take the focus from someone typing.
  const onFailed = (failure: { description: string }): void => onMessage(failure.description);
  Observer.on(GLOBAL_EVENT.PACK_FAILED, onFailed);
  expect(() => app.doPack()).not.toThrow();
  Observer.off(GLOBAL_EVENT.PACK_FAILED, onFailed);
  Observer.off(GLOBAL_EVENT.HIDE_SHADER, onHide);
  expect(hidden).toBe(1);
  expect(messages).toEqual(["Packing error: no pixels"]);
});

describe("adding an image never silently replaces different art of the same name", () => {
  const old = { _base64: "data:image/jpeg;base64,AAAA" };
  const other = { _base64: "data:image/jpeg;base64,BBBB" };

  test("a clash is a used name with different content", () => {
    const current = { "same.jpg": old, "clash.jpg": old };
    const added = { "same.jpg": { _base64: "data:image/jpg;base64,AAAA" }, "clash.jpg": other, "new.jpg": other };
    expect(findNameClashes(current, added)).toEqual(["clash.jpg"]);
  });

  interface IMergeCase {
    name: string;
    keepBoth: boolean;
    added: Record<string, { _base64: string }>;
    expected: Record<string, { _base64: string }>;
  }
  const cases: IMergeCase[] = [
    { name: "keep both", keepBoth: true, added: { "a.b/idle.png": other }, expected: { "a.b/idle.png": old, "a.b/idle-2.png": other } },
    {
      name: "keep both, suffix used by another added file",
      keepBoth: true,
      added: { "a.b/idle.png": other, "a.b/idle-2.png": old },
      expected: { "a.b/idle.png": old, "a.b/idle-3.png": other, "a.b/idle-2.png": old },
    },
    { name: "replace", keepBoth: false, added: { "a.b/idle.png": other }, expected: { "a.b/idle.png": other } },
  ];

  test.each(cases)("$name", ({ keepBoth, added, expected }) => {
    expect(mergeImages({ "a.b/idle.png": old }, added, keepBoth)).toEqual(expected);
  });

  test("two files of one name in a single drop", async () => {
    const loaded = await loadFiles([
      { name: "idle.png", content: "good 1" },
      { name: "idle.png", content: "good 2" },
    ]);
    expect(Object.keys(loaded)).toEqual(["idle.png", "idle-2.png"]);
  });
});
