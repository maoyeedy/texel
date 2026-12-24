import { beforeAll, describe, expect, test } from "bun:test";
import { CliCanvas, installDomShim } from "../src/cli/canvas.ts";
import PackProcessor from "../src/client/PackProcessor.ts";
import MaxRectsBin from "../src/client/packers/MaxRectsBin.ts";
import packers from "../src/client/packers/index.ts";
import TextureRenderer from "../src/client/utils/TextureRenderer.ts";
import type { IImageMap, IPackedRect, IPackOptions, IPackResult } from "../src/client/types.ts";
import { imageMap, pixel, sprite } from "./helpers.ts";

beforeAll(installDomShim);

function pack(images: IImageMap, options: IPackOptions): { result: IPackResult | null; error: string | null } {
  let result: IPackResult | null = null;
  let error: string | null = null;
  PackProcessor.pack(
    images,
    options,
    (res) => {
      result = res;
    },
    (err) => {
      error = err.description;
    },
  );
  return { result, error };
}

/** Stops a pack that opens sheet after sheet without placing anything, before it can fill the memory. */
function boundedPacker(): typeof MaxRectsBin {
  let emptySheets = 0;
  return class extends MaxRectsBin {
    override pack(data: IPackedRect[], method: string): IPackedRect[] {
      const placed = super.pack(data, method);
      if (placed.length === 0 && ++emptySheets > 20) throw new Error("the packer keeps opening empty sheets");
      return placed;
    }
  };
}

describe("a sprite that cannot be placed is reported instead of packed forever", () => {
  test.each([
    { name: "larger sprite last", images: { "a.png": sprite(100, 100), "b.png": sprite(110, 110, {}, 1) } },
    { name: "larger sprite first", images: { "a.png": sprite(110, 110, {}, 1), "b.png": sprite(100, 100) } },
  ])("minimum size does not depend on name order: $name", ({ images }) => {
    const { result, error } = pack(imageMap(images), { width: 120, height: 120, padding: 10, packer: boundedPacker() });
    expect(result).toBeNull();
    expect(error).toBe("Invalid size. Min: 130x130");
  });

  test("the minimum size is the packed size, after trimming", () => {
    const images = imageMap({ "a.png": sprite(130, 130, { left: 20, top: 20, right: 10, bottom: 10 }) });
    const { result, error } = pack(images, { width: 120, height: 120, padding: 10, allowTrim: true, packer: boundedPacker() });
    expect(error).toBeNull();
    expect(result).toHaveLength(1);
  });

  test.each([
    { name: "unknown packer method", images: { "a.png": sprite(8, 8) }, packerMethod: "Nope" },
    { name: "empty image", images: { "a.png": sprite(0, 0) }, packerMethod: undefined },
  ])("a pass that places nothing names the sprite: $name", ({ images, packerMethod }) => {
    const { result, error } = pack(imageMap(images), { width: 64, height: 64, packerMethod, packer: boundedPacker() });
    expect(result).toBeNull();
    expect(error).toContain("a.png");
  });
});

describe("every sprite is on exactly one sheet when several sheets are needed", () => {
  const names = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(4, "0"));
  const cases = packers.flatMap((packer) => [
    { packer, type: packer.type, naming: "dotted file name", files: names.map((n) => `walk.${n}.png`) },
    { packer, type: packer.type, naming: "dotted folder name", files: names.map((n) => `v1.2/walk_${n}.png`) },
  ]);

  test.each(cases)("$type, $naming", ({ packer, files }) => {
    // The last sprite repeats the first one, so duplicates are covered too.
    const images = imageMap(Object.fromEntries(files.map((file, i) => [file, sprite(60, 60, {}, i % 11)])));
    const { result } = pack(images, { width: 128, height: 128, packer, packerMethod: Object.keys(packer.methods)[0], detectIdentical: true });
    expect(result!.length).toBeGreaterThan(1);
    expect(
      result!
        .flat()
        .map((rect) => rect.originalFile || rect.file!)
        .sort(),
    ).toEqual(files);
  });
});

test("rotation stays off for an exporter that cannot describe it", () => {
  const exporter = { type: "x", description: "", allowTrim: true, allowRotation: false, template: "", fileExt: "" };
  const options = { width: 128, height: 128, allowRotation: true, packer: MaxRectsBin, packerMethod: "BottomLeftRule" };
  const images = imageMap({ "tall.png": sprite(12, 90) });
  expect(pack(images, options).result![0][0].rotated).toBe(true);
  expect(pack(images, { ...options, exporter }).result![0][0].rotated).toBe(false);
});

test.each([
  { name: "untrimmed", margins: {}, allowRotation: false },
  { name: "trimmed", margins: { left: 8, top: 5, right: 3, bottom: 6 }, allowRotation: false },
  { name: "trimmed and rotated", margins: { left: 8, top: 5, right: 3, bottom: 6 }, allowRotation: true },
])("extrude repeats the edge pixels of the packed frame: $name", ({ margins, allowRotation }) => {
  const extrude = 2;
  const options = { width: 128, height: 128, extrude, allowTrim: true, allowRotation, packer: MaxRectsBin, packerMethod: "BottomLeftRule" };
  const [[rect]] = pack(imageMap({ "a.png": sprite(24, 60, margins) }), options).result!;
  expect(rect.rotated).toBe(allowRotation);

  const sheet = new TextureRenderer([rect], options).buffer as unknown as CliCanvas;
  const { x, y } = rect.frame;
  const [w, h] = rect.rotated ? [rect.frame.h, rect.frame.w] : [rect.frame.w, rect.frame.h];
  const wrong: string[] = [];
  for (let py = y - extrude; py < y + h + extrude; py++) {
    for (let px = x - extrude; px < x + w + extrude; px++) {
      const nearest = pixel(sheet, Math.min(Math.max(px, x), x + w - 1), Math.min(Math.max(py, y), y + h - 1));
      if (nearest[3] !== 255 || pixel(sheet, px, py).join() !== nearest.join()) wrong.push(`${px},${py}`);
    }
  }
  expect(wrong).toEqual([]);
});
