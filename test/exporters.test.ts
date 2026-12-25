// Snapshot tests for the exporter templates.
// Run `UPDATE_SNAPSHOTS=1 bun test` to (re)generate test/__snapshots__ after an intended change.
import { test, expect } from "bun:test";
import { readFileSync, existsSync, readdirSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import mustache from "mustache";
import wax from "@jvitela/mustache-wax";
import formatters from "../src/client/exporters/formatters.ts";
import list from "../src/client/exporters/list.json";
import type { IExporterTemplateData, IPackedRect } from "../src/client/types.ts";

wax(mustache);
mustache.Formatters = formatters;

const root = join(import.meta.dir, "..");
const templatesDir = join(root, "src/client/resources/static/exporters");
const snapshotsDir = join(import.meta.dir, "__snapshots__");

// Fixed app info, so that snapshots do not change with every version bump.
const appInfo = { displayName: "Texel", version: "0.1.0", url: "https://github.com/maoyeedy/texel" };
// What MaxRectsBin (BestShortSideFit, 256x128, power of two, padding 2,
// extrude 1) returns for these sprites, with rotation allowed and without.
const packed = (name: string, x: number, y: number, source: [number, number], trim: [number, number], size: [number, number], rotated = false) => ({
  name,
  frame: { x, y, w: size[0], h: size[1] },
  spriteSourceSize: { x: trim[0], y: trim[1], w: size[0], h: size[1] },
  sourceSize: { w: source[0], h: source[1] },
  rotated,
  trimmed: source[0] !== size[0] || source[1] !== size[1],
});

const rotating = {
  sheet: { w: 64, h: 128 },
  rects: [
    packed('q"uo<te>.png', 3, 3, [24, 120], [0, 0], [24, 120]),
    packed("a.png", 33, 3, [40, 20], [0, 0], [40, 20], true),
    packed("dir/b & c.png", 33, 49, [48, 32], [4, 2], [36, 24], true),
    packed("it's:50%#1;x.png", 33, 91, [40, 24], [6, 4], [32, 18], true),
  ],
};

const upright = {
  sheet: { w: 128, h: 128 },
  rects: [
    packed('q"uo<te>.png', 3, 3, [24, 120], [0, 0], [24, 120]),
    packed("dir/b & c.png", 33, 3, [48, 32], [4, 2], [36, 24]),
    packed("a.png", 33, 33, [40, 20], [0, 0], [40, 20]),
    packed("it's:50%#1;x.png", 75, 3, [40, 24], [6, 4], [32, 18]),
  ],
};

// Mirrors what prepareData() in src/client/exporters/index.ts hands to the templates.
function makeData(layout: typeof rotating, scale: number, trimMode: string, prepend: boolean, removeExt: boolean): IExporterTemplateData {
  const crop = trimMode === "crop";
  const rects: IPackedRect[] = layout.rects.map((item) => {
    let name = removeExt ? item.name.replace(/\.[^.]+$/, "") : item.name;
    if (!prepend) name = name.split("/").pop()!;
    const frame = { ...item.frame, hw: item.frame.w / 2, hh: item.frame.h / 2 };
    const spriteSourceSize = crop ? { ...item.spriteSourceSize, x: 0, y: 0 } : { ...item.spriteSourceSize };
    const sourceSize = crop ? { w: item.spriteSourceSize.w, h: item.spriteSourceSize.h } : { ...item.sourceSize };
    for (const k of Object.keys(frame) as (keyof typeof frame)[]) frame[k] *= scale;
    for (const k of Object.keys(spriteSourceSize) as (keyof typeof spriteSourceSize)[]) spriteSourceSize[k] *= scale;
    sourceSize.w *= scale;
    sourceSize.h *= scale;
    return { name, frame, spriteSourceSize, sourceSize, rotated: item.rotated, trimmed: !crop && item.trimmed };
  });
  rects[0].first = true;
  rects[rects.length - 1].last = true;
  return {
    rects,
    config: {
      imageName: "texture",
      imageFile: "texture.png",
      imageWidth: layout.sheet.w * scale,
      imageHeight: layout.sheet.h * scale,
      format: "RGBA8888",
      scale,
      textureFormat: "png",
      base64Prefix: "data:image/png;base64,",
      width: 256,
      height: 128,
      trimMode,
      prependFolderName: prepend,
      removeFileExtension: removeExt,
      base64Export: false,
      powerOfTwo: true,
      allowRotation: layout === rotating,
      allowTrim: true,
      padding: 2,
      extrude: 1,
    },
    appInfo,
  };
}

const variants = (layout: typeof rotating): Record<string, IExporterTemplateData> => ({
  v1: makeData(layout, 1, "trim", true, false),
  v2: makeData(layout, 0.5, "crop", false, true),
});

for (const exporter of list.filter((e) => e.template)) {
  // Exporters that share a template share its snapshot, so the layout follows the template.
  const rotates = list.some((other) => other.template === exporter.template && other.allowRotation);
  for (const [variant, data] of Object.entries(variants(rotates ? rotating : upright))) {
    test(`exporter ${exporter.type} (${exporter.template}) / ${variant}`, () => {
      const template = readFileSync(join(templatesDir, exporter.template), "utf8");
      const actual = mustache.render(template, data);
      const file = join(snapshotsDir, `${exporter.template}.${variant}.txt`);

      if (process.env.UPDATE_SNAPSHOTS) {
        mkdirSync(snapshotsDir, { recursive: true });
        writeFileSync(file, actual);
        return;
      }

      expect(existsSync(file)).toBeTruthy();
      expect(actual).toBe(readFileSync(file, "utf8"));
    });
  }
}

test("every template listed in list.json exists", () => {
  for (const exporter of list.filter((e) => e.template)) {
    expect(existsSync(join(templatesDir, exporter.template))).toBeTruthy();
  }
});

test("every template file is listed in list.json", () => {
  const listed = new Set(list.filter((e) => e.template).map((e) => e.template));
  for (const file of readdirSync(templatesDir)) {
    expect(listed.has(file)).toBeTruthy();
  }
});

test("formatters", () => {
  expect(formatters.add(1, 2)).toBe(3);
  expect(formatters.subtract(5, 2)).toBe(3);
  expect(formatters.multiply(3, 4)).toBe(12);
  expect(formatters.divide(9, 3)).toBe(3);
  expect(formatters.mirror(2, 3, 10)).toBe(5);
  expect(formatters.offsetLeft(10, 20, 8)).toBe(16);
  expect(formatters.offsetRight(10, 20, 8)).toBe(-16);
  expect(formatters.escapeName("a%b#c:d;e\\f/g")).toBe("a%25b%23c%3Ad%3Be-f-g");
});
