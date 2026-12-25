import { afterAll, beforeAll, expect, test } from "bun:test";
import { installDomShim } from "../src/cli/canvas.ts";
import APP, { type IPackFailure } from "../src/client/APP.ts";
import { Observer, GLOBAL_EVENT } from "../src/client/Observer.ts";
import PackProcessor from "../src/client/PackProcessor.ts";
import { getExporterByType } from "../src/client/exporters/index.ts";
import MaxRectsBin from "../src/client/packers/MaxRectsBin.ts";
import type { IPackOptions } from "../src/client/types.ts";
import { imageMap, sprite } from "./helpers.ts";

beforeAll(installDomShim);

const app = new APP();
afterAll(() => {
  Observer.removeAllListeners();
  APP.i = null;
});

type Sizes = [number, number][];

/** What the page shows for these sprites and settings; null when they pack. */
function failureOf(sprites: Sizes, options: IPackOptions): IPackFailure | null {
  app.images = imageMap(Object.fromEntries(sprites.map(([w, h], ix) => [`${ix}.png`, sprite(w, h, {}, ix)])));
  app.packOptions = { packer: MaxRectsBin, packerMethod: MaxRectsBin.methods.BestShortSideFit, ...options };
  let failure: IPackFailure | null = null;
  const note = (next: IPackFailure): void => void (failure = next);
  Observer.on(GLOBAL_EVENT.PACK_FAILED, note);
  app.doPack();
  Observer.off(GLOBAL_EVENT.PACK_FAILED, note);
  return failure;
}

function packs(options: IPackOptions): boolean {
  let done = false;
  PackProcessor.pack(app.images, options, () => (done = true));
  return done;
}

/** Presses each button the notice offers and names the ones that end in another error. */
function deadButtons(sprites: Sizes, options: IPackOptions): string[] {
  const size = failureOf(sprites, options)?.size;
  if (!size) return [];
  const settings = app.packOptions;
  const dead: string[] = [];
  if (!packs({ ...settings, width: size.useWidth, height: size.useHeight }) || size.sheets === 0) dead.push("Use");
  if (size.powerOfTwoOff && !packs({ ...settings, powerOfTwo: false })) dead.push("Turn Off Power of Two");
  return dead;
}

const rotating = getExporterByType("JSON (hash)")!;
const fixedDirection = getExporterByType("Unity3D")!;

test.each([
  {
    name: "a format that cannot rotate, with rotation stored on",
    sprites: [[90, 200]] satisfies Sizes,
    options: { width: 300, height: 100, powerOfTwo: true, allowRotation: true, exporter: fixedDirection },
  },
  {
    name: "one Max side 0 with rotation",
    sprites: [
      [231, 26],
      [213, 51],
    ] satisfies Sizes,
    options: { width: 64, height: 0, powerOfTwo: true, padding: 3, allowRotation: true, exporter: rotating },
  },
])("every offered fix packs: $name", ({ sprites, options }) => {
  expect(failureOf(sprites, options)).not.toBeNull();
  expect(deadButtons(sprites, options)).toEqual([]);
});

test("Power of Two off is offered when the typed size is large enough", () => {
  const options = { width: 100, height: 100, powerOfTwo: true };
  expect(failureOf([[90, 90]], options)?.size?.powerOfTwoOff).toBe(true);
});

/** Mulberry32, so that a failing case can be run again. */
function random(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test("every offered fix packs, for generated sprites and settings", () => {
  const next = random(1);
  const int = (max: number): number => Math.floor(next() * max);
  const side = (): number => (int(4) === 0 ? 0 : 1 + int(320));
  const bad: unknown[] = [];
  let failures = 0;
  for (let run = 0; run < 600; run++) {
    const sprites: Sizes = Array.from({ length: 1 + int(3) }, () => [1 + int(240), 1 + int(240)]);
    const options = {
      width: side(),
      height: side(),
      powerOfTwo: int(2) === 0,
      padding: int(4),
      allowRotation: int(2) === 0,
      exporter: int(2) === 0 ? rotating : fixedDirection,
    };
    if (!failureOf(sprites, options)) continue;
    failures++;
    const dead = deadButtons(sprites, options);
    if (dead.length) bad.push({ run, sprites, ...options, exporter: options.exporter.type, dead });
  }
  expect(failures).toBeGreaterThan(120);
  expect(bad).toEqual([]);
}, 30_000);

test("every Max side that blocks a sprite is marked, not only the largest sprite's", () => {
  const failure = failureOf(
    [
      [200, 20],
      [20, 150],
    ],
    { width: 100, height: 100 },
  );
  expect(failure?.size).toMatchObject({ wide: true, high: true });
});
