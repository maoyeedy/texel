import { beforeAll, expect, test } from "bun:test";
import { installDomShim } from "../src/cli/canvas.ts";
import PackProcessor, { type IPackError } from "../src/client/PackProcessor.ts";
import MaxRectsBin from "../src/client/packers/MaxRectsBin.ts";
import TextureRenderer from "../src/client/utils/TextureRenderer.ts";
import { sizeFix } from "../src/client/maxSize.ts";
import { fitZoom, nextView, zoomStep } from "../src/client/ui/zoom.ts";
import type { IPackOptions, IPackResult } from "../src/client/types.ts";
import { imageMap, sprite } from "./helpers.ts";

beforeAll(installDomShim);

const base: IPackOptions = { packer: MaxRectsBin, packerMethod: MaxRectsBin.methods.BestShortSideFit };

function pack(sprites: Record<string, [number, number]>, options: IPackOptions): { result: IPackResult; error: IPackError | null } {
  const images = imageMap(Object.fromEntries(Object.entries(sprites).map(([name, [w, h]]) => [name, sprite(w, h)])));
  let result: IPackResult = [];
  let error: IPackError | null = null;
  PackProcessor.pack(
    images,
    { ...base, ...options },
    (res) => (result = res),
    (err) => (error = err),
  );
  return { result, error };
}

// Max Size is a ceiling: a typed size never grows, 0 rounds up around the content.
test.each([
  { typed: 1500, powerOfTwo: true, fixedSize: true, side: 1024 },
  { typed: 1500, powerOfTwo: false, fixedSize: true, side: 1500 },
  { typed: 1024, powerOfTwo: true, fixedSize: true, side: 1024 },
  { typed: 1500, powerOfTwo: true, fixedSize: false, side: 128 },
  { typed: 1500, powerOfTwo: false, fixedSize: false, side: 100 },
  { typed: 0, powerOfTwo: true, fixedSize: false, side: 128 },
  { typed: 0, powerOfTwo: true, fixedSize: true, side: 128 },
  { typed: 0, powerOfTwo: false, fixedSize: false, side: 100 },
])("Max Size $typed, power of two $powerOfTwo, fixed $fixedSize gives a $side sheet", ({ typed, side, ...flags }) => {
  const options = { width: typed, height: typed, ...flags };
  const { result, error } = pack({ "a.png": [100, 100] }, options);
  expect(error).toBeNull();
  expect(TextureRenderer.getSize(result[0], options)).toEqual({ width: side, height: side });
});

test("a single sprite packs with padding when there is no limit", () => {
  expect(pack({ "a.png": [32, 32] }, { padding: 2 }).error).toBeNull();
});

test("the error lists every sprite that does not fit, and the suggested size packs", () => {
  const sprites: Record<string, [number, number]> = { "small.png": [10, 10], "wide.png": [200, 20], "big.png": [100, 100] };
  const options = { width: 90, height: 90, powerOfTwo: true, padding: 1 };
  const { error } = pack(sprites, options);
  expect(error!.blocked).toEqual([
    { file: "big.png", w: 102, h: 102 },
    { file: "wide.png", w: 202, h: 22 },
  ]);

  const fix = sizeFix(error!.blocked!, options)!;
  expect(fix).toMatchObject({ limitWidth: 64, limitHeight: 64, rounded: true, useWidth: 256, useHeight: 128 });
  expect(pack(sprites, { ...options, width: fix.useWidth, height: fix.useHeight }).error).toBeNull();
});

test.each([
  { sheets: [[128, 128]], box: [1000, 600], zoom: 4 },
  {
    sheets: [
      [256, 256],
      [256, 256],
    ],
    box: [1100, 540],
    zoom: 2,
  },
  { sheets: [[2048, 2048]], box: [268, 600], zoom: 0.13 },
])("Fit shows all of $sheets in $box", ({ sheets, box, zoom }) => {
  const sizes = sheets.map(([width, height]) => ({ width: width, height: height }));
  expect(fitZoom(sizes, { width: box[0], height: box[1] }, { gap: 8, caption: 0 })).toBe(zoom);
});

test.each([
  { from: 1, direction: 1 as const, to: 2 },
  { from: 1, direction: -1 as const, to: 0.5 },
  { from: 0.12, direction: 1 as const, to: 0.25 },
  { from: 0.12, direction: -1 as const, to: 0.12 },
  { from: 8, direction: 1 as const, to: 8 },
])("a zoom step from $from goes to $to", ({ from, direction, to }) => {
  expect(zoomStep(from, direction)).toBe(to);
});

// Sheets are 100x100 unless said otherwise, in a 500x500 box with a gap of 8.
test.each([
  { name: "the first pack fits", last: null, sheets: [100], to: { zoom: 4, columns: 1 } },
  { name: "smaller sheets don't zoom in", last: { zoom: 2, columns: 1, count: 1 }, sheets: [50], to: { zoom: 2, columns: 1 } },
  { name: "the zoom stays while they fit", last: { zoom: 2, columns: 1, count: 1 }, sheets: [200], to: { zoom: 2, columns: 1 } },
  { name: "it zooms out when they don't", last: { zoom: 4, columns: 1, count: 1 }, sheets: [200], to: { zoom: 2, columns: 1 } },
  { name: "side by side stays", last: { zoom: 1, columns: 2, count: 2 }, sheets: [100, 100, 100], to: { zoom: 1, columns: 3 } },
  { name: "stacked stays", last: { zoom: 1, columns: 1, count: 2 }, sheets: [100, 100], to: { zoom: 1, columns: 1 } },
  { name: "stacked turns before it zooms out", last: { zoom: 2, columns: 1, count: 2 }, sheets: [100, 100, 100], to: { zoom: 2, columns: 2 } },
  { name: "a picked zoom stays", last: { zoom: 1, columns: 2, count: 2 }, sheets: [400, 400], picked: 2, to: { zoom: 2, columns: 1 } },
])("after a repack: $name", ({ last, sheets, picked, to }) => {
  const sizes = sheets.map((side) => ({ width: side, height: side }));
  expect(nextView(last, sizes, { width: 500, height: 500 }, { gap: 8, caption: 0 }, picked ?? null)).toMatchObject(to);
});

// Fit is pressed only while the sheets are at the size a click on it would give.
test.each([
  { name: "the first pack", last: null, side: 100, fitted: true },
  { name: "after a zoom out that left room", last: { zoom: 1, columns: 1, count: 1 }, side: 100, fitted: false },
  { name: "a kept zoom that still is the fit", last: { zoom: 2, columns: 1, count: 1 }, side: 200, fitted: true },
  { name: "another picked zoom", last: null, side: 100, picked: 1, fitted: false },
  { name: "the fitted zoom picked", last: null, side: 100, picked: 4, fitted: true },
])("Fit after $name is pressed: $fitted", ({ last, side, picked, fitted }) => {
  const sheets = [{ width: side, height: side }];
  expect(nextView(last, sheets, { width: 500, height: 500 }, { gap: 8, caption: 0 }, picked ?? null).fitted).toBe(fitted);
});
