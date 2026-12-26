import { beforeAll, expect, test } from "bun:test";
import { installDomShim } from "../src/cli/canvas.ts";
import { getExporterByType } from "../src/cli/exporter.ts";
import PackProcessor from "../src/client/PackProcessor.ts";
import MaxRectsBin from "../src/client/packers/MaxRectsBin.ts";
import { imageMap, sprite } from "./helpers.ts";

beforeAll(installDomShim);

// Stored options keep "allow trim" after a custom exporter has it unticked.
test("an exporter without trim support gets untrimmed sprites even when the options ask for trim", () => {
  const exporter = getExporterByType("css (old)")!;
  let frame: unknown;
  PackProcessor.pack(imageMap({ "a.png": sprite(16, 16, { left: 4, top: 4 }) }), { width: 64, height: 64, packer: MaxRectsBin, allowTrim: true, exporter }, (result) => {
    frame = result[0][0].frame;
  });
  expect(frame).toEqual({ x: 0, y: 0, w: 16, h: 16 });
});

// Phaser draws rotated atlas frames wrongly, so its exporters must not get any. PixiJS reads them correctly.
test.each([
  { type: "Phaser (hash)", rotated: false },
  { type: "Phaser (array)", rotated: false },
  { type: "Phaser 3", rotated: false },
  { type: "JSON (hash)", rotated: true },
  { type: "pixi.js", rotated: true },
])("$type gets rotated sprites when the options ask for rotation: $rotated", ({ type, rotated }) => {
  // Upright these need two 40x20 rows; only a turned 40x20 fits beside the 40x40 on a 60x40 sheet.
  const images = imageMap({ "a.png": sprite(40, 40), "b.png": sprite(40, 20, {}, 1) });
  let flags: boolean[] = [];
  PackProcessor.pack(images, { width: 60, height: 40, packer: MaxRectsBin, allowRotation: true, exporter: getExporterByType(type)! }, (result) => {
    flags = result.flat().map((rect) => rect.rotated);
  });
  expect(flags.includes(true)).toBe(rotated);
});
