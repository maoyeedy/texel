import { beforeAll, expect, test } from "bun:test";
import { installDomShim } from "../src/cli/canvas.ts";
import PackProcessor from "../src/client/PackProcessor.ts";
import MaxRectsBin from "../src/client/packers/MaxRectsBin.ts";
import MaxRectsPacker from "../src/client/packers/MaxRectsPacker.ts";
import TextureRenderer from "../src/client/utils/TextureRenderer.ts";
import type { IPackedRect, IPackOptions, IPackResult } from "../src/client/types.ts";
import { imageMap, sprite } from "./helpers.ts";

beforeAll(installDomShim);

const base: IPackOptions = { width: 2048, height: 2048, packer: MaxRectsBin, allowRotation: true, detectIdentical: true };

/** Deterministic mixed sizes; every seventh sprite repeats the pixels of the one before it. */
function sprites(count: number, w: (ix: number) => number, h: (ix: number) => number): Record<string, ReturnType<typeof sprite>> {
  return Object.fromEntries(
    Array.from({ length: count }, (_, ix) => {
      const of = ix % 7 === 6 ? ix - 1 : ix;
      return [`${String(ix).padStart(4, "0")}.png`, sprite(w(of), h(of), {}, of % 251)];
    }),
  );
}

function pack(images: ReturnType<typeof sprites>, options: IPackOptions): IPackResult {
  let result: IPackResult = [];
  PackProcessor.pack(
    imageMap(images),
    options,
    (res) => (result = res),
    (err) => {
      throw new Error(err.description);
    },
  );
  return result;
}

/** Every pixel square that a rect takes, with padding and extrude, is inside the sheet and its own. */
function overlaps(sheet: IPackedRect[], options: IPackOptions): number {
  const margin = (options.padding ?? 0) + (options.extrude ?? 0);
  const size = TextureRenderer.getSize(sheet, options);
  const taken = new Set<number>();
  let bad = 0;
  for (const rect of sheet.filter((item) => !item.cloned)) {
    const [w, h] = rect.rotated ? [rect.frame.h, rect.frame.w] : [rect.frame.w, rect.frame.h];
    for (let y = rect.frame.y - margin; y < rect.frame.y + h + margin; y++) {
      for (let x = rect.frame.x - margin; x < rect.frame.x + w + margin; x++) {
        if (x < 0 || y < 0 || x >= size.width || y >= size.height || taken.has(y * size.width + x)) bad++;
        taken.add(y * size.width + x);
      }
    }
  }
  return bad;
}

const tiles = (): number => 16;
const mixedW = (ix: number): number => 4 + ((ix * 37) % 41);
const mixedH = (ix: number): number => 4 + ((ix * 53) % 29);

test.each([
  { name: "equal tiles", count: 300, w: tiles, h: tiles, options: {} },
  { name: "equal tiles with no limit", count: 300, w: tiles, h: tiles, options: { width: 0, height: 0 } },
  { name: "mixed sizes, padding and extrude", count: 200, w: mixedW, h: mixedH, options: { padding: 2, extrude: 1 } },
  { name: "Power of Two", count: 300, w: tiles, h: tiles, options: { powerOfTwo: true } },
  { name: "MaxRectsPacker", count: 200, w: mixedW, h: mixedH, options: { packer: MaxRectsPacker, packerMethod: "Square" } },
])("a mostly empty or long thin sheet is made smaller: $name", ({ count, w, h, options }) => {
  const all = { ...base, ...options };
  const images = sprites(count, w, h);
  const result = pack(images, all);
  expect(result).toHaveLength(1);
  const sheet = result[0];
  // A duplicate's rect keeps the name of the sprite it shares its place with.
  expect(sheet.map((rect) => (rect.cloned ? rect.originalFile : rect.file)).sort()).toEqual(Object.keys(images));
  expect(overlaps(sheet, all)).toBe(0);
  for (const rect of sheet) expect([rect.frame.w, rect.frame.h]).toEqual([images[rect.file!].width, images[rect.file!].height]);

  const size = TextureRenderer.getSize(sheet, all);
  expect(Math.max(size.width / size.height, size.height / size.width)).toBeLessThanOrEqual(4);
  const margin = 2 * ((all.padding ?? 0) + (all.extrude ?? 0));
  const used = sheet.filter((rect) => !rect.cloned).reduce((sum, rect) => sum + (rect.frame.w + margin) * (rect.frame.h + margin), 0);
  // A power-of-two sheet cannot be fuller than its step allows.
  expect(used / (size.width * size.height)).toBeGreaterThan(all.powerOfTwo ? 0.45 : 0.85);
});

test("the last sheet of several is made smaller, the full ones stay", () => {
  // 1024 tiles fill a 512x512 sheet; 76 are left for the second.
  const all = { ...base, width: 512, height: 512, detectIdentical: false };
  const result = pack(sprites(1100, tiles, tiles), all);
  expect(result.map((sheet) => sheet.length)).toEqual([1024, 76]);
  expect(TextureRenderer.getSize(result[0], all)).toEqual({ width: 512, height: 512 });
  const last = TextureRenderer.getSize(result[1], all);
  expect((76 * 16 * 16) / (last.width * last.height)).toBeGreaterThan(0.85);
});

test("Fixed Size keeps its sheet and places", () => {
  const sheet = pack(sprites(300, tiles, tiles), { ...base, fixedSize: true })[0];
  expect(TextureRenderer.getSize(sheet, { ...base, fixedSize: true })).toEqual({ width: 2048, height: 2048 });
  expect(Math.max(...sheet.map((rect) => rect.frame.y))).toBeGreaterThan(1000);
});

test("the same sprites give the same places", () => {
  const places = (): unknown =>
    pack(sprites(1200, mixedW, mixedH), base)
      .flat()
      .map((rect) => [rect.file, rect.frame.x, rect.frame.y, rect.rotated]);
  expect(places()).toEqual(places());
}, 60_000);
