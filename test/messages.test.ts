import { afterAll, beforeAll, expect, spyOn, test } from "bun:test";
import { installDomShim } from "../src/cli/canvas.ts";
import APP from "../src/client/APP.ts";
import { Observer, GLOBAL_EVENT } from "../src/client/Observer.ts";
import MaxRectsBin from "../src/client/packers/MaxRectsBin.ts";
import { createMessageQueue } from "../src/client/ui/messageQueue.ts";
import { imageMap, sprite } from "./helpers.ts";

beforeAll(installDomShim);

const app = new APP();
afterAll(() => {
  Observer.removeAllListeners();
  APP.i = null;
});

const SKIPPED = "Skipped, not a readable image: bad.png";

/** Packs one 32x32 sprite on a square sheet; 10 is too small for it. */
function pack(size: number, padding: number = 0): void {
  app.images = imageMap({ "a.png": sprite(32, 32) });
  app.packOptions = { width: size, height: size, padding, packer: MaxRectsBin, packerMethod: MaxRectsBin.methods.BestShortSideFit };
  app.doPack();
}

const skipped = (): void => void Observer.emit(GLOBAL_EVENT.SHOW_MESSAGE, SKIPPED);

const cases: { name: string; steps: (() => void)[]; dialogs: string[] }[] = [
  { name: "a newer error replaces the older one", steps: [() => pack(10), () => pack(10, 1), () => pack(10, 2)], dialogs: ["Invalid size. Min: 36x36"] },
  { name: "a successful pack removes it", steps: [() => pack(10), () => pack(64)], dialogs: [] },
  { name: "other messages stay, after a success", steps: [() => pack(10), skipped, () => pack(64)], dialogs: [SKIPPED] },
  { name: "other messages stay, after a new error", steps: [skipped, () => pack(10), () => pack(10, 1)], dialogs: [SKIPPED, "Invalid size. Min: 34x34"] },
];

test.each(cases)("only the current packing error is shown: $name", ({ steps, dialogs }) => {
  let current: unknown = null;
  const queue = createMessageQueue((message) => {
    current = message?.content ?? null;
  });
  for (const step of steps) step();
  const seen: unknown[] = [];
  while (current !== null && seen.length < 10) {
    seen.push(current);
    queue.close();
  }
  queue.dispose();
  expect(seen).toEqual(dialogs);
});

// The sheet of an earlier pack no longer matches the settings, so there is nothing to export.
test.each([
  { name: "after the pack failed", change: () => pack(10) },
  {
    name: "while the pack that will fail is still waiting",
    change: () => app.onPackOptionsChanged({ ...app.packOptions, width: 10, height: 10 }),
  },
])("export writes no sheet $name", ({ change }) => {
  pack(64);
  change();
  let exporting = 0;
  const count = (): void => void exporting++;
  Observer.on(GLOBAL_EVENT.SHOW_SHADER, count);
  // A real export would go on to draw with a browser canvas; stop it at its first step.
  const doExport = spyOn(app, "doExport").mockImplementation(async () => {});
  app.startExport();
  doExport.mockRestore();
  Observer.off(GLOBAL_EVENT.SHOW_SHADER, count);
  expect(exporting).toBe(0);
  expect(Object.keys(app.images)).toEqual(["a.png"]);
});
