// Packs real pixels, exports them and reads the data file back by the rules of the target format.
import { beforeAll, describe, expect, test } from "bun:test";
import { CliCanvas, installDomShim } from "../src/cli/canvas.ts";
import { getExporterByType, renderExporter } from "../src/cli/exporter.ts";
import PackProcessor from "../src/client/PackProcessor.ts";
import MaxRectsBin from "../src/client/packers/MaxRectsBin.ts";
import Spine from "../src/client/splitters/Spine.ts";
import TextureRenderer from "../src/client/utils/TextureRenderer.ts";
import type { IPackOptions } from "../src/client/types.ts";
import { imageMap, pixel, sprite, type ITestImage } from "./helpers.ts";

beforeAll(installDomShim);

function exportSheet(type: string, images: Record<string, ITestImage>, extra: IPackOptions = {}): { text: string; sheet: CliCanvas } {
  const exporter = getExporterByType(type)!;
  const options: IPackOptions = { width: 256, height: 256, allowTrim: true, allowRotation: true, packer: MaxRectsBin, packerMethod: "BottomLeftRule", exporter, scale: 1, ...extra };
  let sheet!: CliCanvas;
  let text = "";
  PackProcessor.pack(
    imageMap(images),
    options,
    (result) => {
      expect(result).toHaveLength(1);
      sheet = new TextureRenderer(result[0], options).scale(options.scale!) as unknown as CliCanvas;
      text = renderExporter(exporter, result[0], { ...options, imageName: "atlas", imageFile: "atlas.png", textureFormat: "png", imageWidth: sheet.width, imageHeight: sheet.height });
    },
    (err) => {
      throw new Error(err.description);
    },
  );
  return { text, sheet };
}

/** Where a format says a sprite is: its rect in the sheet and its place in the source image. */
interface IPlacement {
  frame: { x: number; y: number; w: number; h: number };
  offset: { x: number; y: number };
  source: { w: number; h: number };
}

function expectRestored(sheet: CliCanvas, placement: IPlacement, original: ITestImage): void {
  const { frame, offset, source } = placement;
  expect(source).toEqual({ w: original.width, h: original.height });
  const wrong: string[] = [];
  for (let y = 0; y < source.h; y++) {
    for (let x = 0; x < source.w; x++) {
      const fx = x - offset.x;
      const fy = y - offset.y;
      const inside = fx >= 0 && fy >= 0 && fx < frame.w && fy < frame.h;
      const actual = inside ? pixel(sheet, frame.x + fx, frame.y + fy) : [0, 0, 0, 0];
      if (actual.join() !== pixel(original, x, y).join()) wrong.push(`${x},${y}`);
    }
  }
  expect(wrong).toEqual([]);
}

const IMAGES = {
  "tall.png": sprite(12, 90, {}, 1),
  "trimmed.png": sprite(64, 20, { left: 10, top: 4, right: 30, bottom: 1 }, 2),
};

describe("Unity3D pivots", () => {
  // 64x64 source, art 24x16 at 10,20: the centre 32,32 is 22 right and 12 below
  // the art's top left, which is 22/24 and, from the bottom, 4/16.
  const images = { "walk.png": sprite(64, 64, { left: 10, top: 20, right: 30, bottom: 28 }, 1), "full.png": sprite(20, 30, {}, 2) };

  test.each([
    { name: "trim", options: {}, pivot: [22 / 24, 0.25] },
    { name: "trim at half scale", options: { scale: 0.5 }, pivot: [22 / 24, 0.25] },
    { name: "crop makes the art the whole sprite", options: { trimMode: "crop" }, pivot: [0.5, 0.5] },
  ])("the pivot is the centre of the source image: $name", ({ options, pivot }) => {
    const { text } = exportSheet("Unity3D", images, options);
    const pivotOf = (name: string): number[] =>
      text
        .split("\n")
        .find((line) => line.startsWith(`${name};`))!
        .split(";")
        .slice(5, 7)
        .map(Number);
    expect(pivotOf("walk.png")[0]).toBeCloseTo(pivot[0], 6);
    expect(pivotOf("walk.png")[1]).toBeCloseTo(pivot[1], 6);
    expect(pivotOf("full.png")).toEqual([0.5, 0.5]);
  });
});

interface IGodotSprite {
  filename: string;
  region: { x: number; y: number; w: number; h: number };
  margin: { x: number; y: number; w: number; h: number };
}

test.each(["Godot (atlas)", "Godot (tileset)"])("%s: region plus margin restores the source image", (type) => {
  const { text, sheet } = exportSheet(type, IMAGES);
  // The template leaves a trailing comma that Godot accepts and JSON.parse does not.
  const data = JSON.parse(text.replace(/,(\s*\})/g, "$1")) as { textures: { sprites: IGodotSprite[] }[] };
  const sprites = new Map(data.textures[0].sprites.map((item) => [item.filename, item]));
  for (const [name, original] of Object.entries(IMAGES)) {
    const { region, margin } = sprites.get(name)!;
    expectRestored(sheet, { frame: region, offset: margin, source: { w: region.w + margin.w, h: region.h + margin.h } }, original);
  }
});

describe("Spine", () => {
  test("xy, size, orig and the bottom-left offset restore the source image", () => {
    const { text, sheet } = exportSheet("Spine", IMAGES);
    for (const [name, original] of Object.entries(IMAGES)) {
      const block = text.slice(text.indexOf(`\n${name}\n`));
      const pair = (key: string): number[] => new RegExp(`${key}: (\\S+)`).exec(block)![1].split(",").map(Number);
      expect(/rotate: (\S+)/.exec(block)![1]).toBe("false");
      const [x, y] = pair("xy");
      const [w, h] = pair("size");
      const [sourceW, sourceH] = pair("orig");
      const [left, bottom] = pair("offset");
      expectRestored(sheet, { frame: { x, y, w, h }, offset: { x: left, y: sourceH - bottom - h }, source: { w: sourceW, h: sourceH } }, original);
    }
  });

  test("the splitter reads the offset from the bottom-left corner", () => {
    const { text } = exportSheet("Spine", IMAGES);
    Spine.split(text, { width: 0, height: 0, padding: 0, textureWidth: 0, textureHeight: 0 }, (items) => {
      expect(items.find((item) => item.name === "trimmed.png")!.spriteSourceSize).toEqual({ x: 10, y: 4, w: 24, h: 15 });
    });
    expect.assertions(2);
  });
});

test("Phaser 3 names the texture file that is written", () => {
  const data = JSON.parse(exportSheet("Phaser 3", IMAGES).text) as { textures: { image: string }[] };
  expect(data.textures[0].image).toBe("atlas.png");
});
