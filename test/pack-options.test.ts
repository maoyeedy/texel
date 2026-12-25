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
