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
const appInfo = { displayName: "Free texture packer", version: "0.6.7", url: "https://github.com/odrick/free-tex-packer" };
const names = ["a.png", "dir/b & c.png", 'q"uo<te>.png', "it's:50%#1;x.png"];

// Mirrors what prepareData() in src/client/exporters/index.ts hands to the templates.
function makeData(scale: number, trimMode: string, prepend: boolean, removeExt: boolean): IExporterTemplateData {
  const rects: IPackedRect[] = names.map((n, i) => {
    let name = removeExt ? n.replace(/\.[^.]+$/, "") : n;
    if (!prepend) name = name.split("/").pop()!;
    const frame = { x: i * 10 + 1, y: i * 7, w: 32 + i, h: 17 + i, hw: 0, hh: 0 };
    frame.hw = frame.w / 2;
    frame.hh = frame.h / 2;
    for (const k of Object.keys(frame) as (keyof typeof frame)[]) frame[k] *= scale;
    return {
      name,
      frame,
      spriteSourceSize: { x: i, y: 2 * i, w: 30, h: 15 },
      sourceSize: { w: 40, h: 20 },
      rotated: i % 2 === 1,
      trimmed: trimMode !== "crop" && i !== 0,
    };
  });
  rects[0].first = true;
  rects[rects.length - 1].last = true;
  return {
    rects,
    config: {
      imageName: "texture",
      imageFile: "texture.png",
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
      allowRotation: true,
      allowTrim: true,
      padding: 2,
      extrude: 1,
    },
    appInfo,
  };
}

const variants: Record<string, IExporterTemplateData> = {
  v1: makeData(1, "trim", true, false),
  v2: makeData(0.5, "crop", false, true),
};

for (const exporter of list.filter((e) => e.template)) {
  for (const [variant, data] of Object.entries(variants)) {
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
