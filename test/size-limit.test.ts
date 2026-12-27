import { afterAll, beforeAll, expect, spyOn, test } from "bun:test";
import { installDomShim } from "../src/cli/canvas.ts";
import APP from "../src/client/APP.ts";
import { Observer, GLOBAL_EVENT } from "../src/client/Observer.ts";
import { getExporterByType } from "../src/client/exporters/index.ts";
import Downloader from "../src/client/platform/web/Downloader.ts";
import { sizeFix, sizeLimit } from "../src/client/maxSize.ts";
import { applyOptionsDefaults, isDefaultOptions, resetOptions } from "../src/client/ui/packOptions.ts";

beforeAll(installDomShim);
afterAll(() => {
  Observer.removeAllListeners();
  APP.i = null;
});

test.each([
  { typed: 10_000_000_000_000_000, side: 16384 },
  { typed: 20000, side: 16384 },
  { typed: 16384, side: 16384 },
  { typed: 100.5, side: 100 },
  { typed: -5, side: 0 },
  { typed: Infinity, side: 16384 },
])("a Max Size of $typed is stored as $side", ({ typed, side }) => {
  expect(applyOptionsDefaults({ width: typed, height: typed })).toMatchObject({ width: side, height: side });
  expect(sizeLimit(typed, false)).toBe(side);
});

test("a sprite wider than a sheet can be is blocked also with no limit", () => {
  expect(sizeFix([{ file: "a.png", w: 20000, h: 10 }], { width: 0, height: 0 })).toMatchObject({ limitWidth: 16384, wide: true, useWidth: 16384 });
});

test("an empty image from the browser is an error, not a file", async () => {
  const app = new APP();
  app.packOptions = { exporter: getExporterByType("JSON (hash)")!, textureName: "texture", textureFormat: "png", filter: "none", scale: 1 };
  const canvas = { width: 32768, height: 32768, toDataURL: () => "data:," } as unknown as HTMLCanvasElement;
  app.packResult = [{ data: [], buffer: canvas, renderer: { scale: () => canvas } as never }];
  const messages: unknown[] = [];
  const note = (message: unknown): void => void messages.push(message);
  Observer.on(GLOBAL_EVENT.SHOW_MESSAGE, note);
  const save = spyOn(Downloader, "run").mockImplementation(() => {});
  await app.doExport();
  expect(save).not.toHaveBeenCalled();
  save.mockRestore();
  Observer.off(GLOBAL_EVENT.SHOW_MESSAGE, note);
  expect(messages).toEqual(["This sheet is too large for the browser. Lower Max Size."]);
});

test("Reset brings every shown setting back and keeps the hidden ones", () => {
  const changed = applyOptionsDefaults({ width: 64, padding: 2, textureName: "hero", packer: "OptimalPacker", tinifyKey: "key", savePath: "out" });
  expect(isDefaultOptions(changed)).toBe(false);
  const reset = resetOptions(changed);
  expect(reset).toMatchObject({ width: 2048, padding: 0, textureName: "texture", packer: "MaxRectsBin", tinifyKey: "key", savePath: "out" });
  expect(isDefaultOptions(reset)).toBe(true);
});
