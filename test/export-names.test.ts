// Names go into JSON and XML data files, which must stay readable whatever a file is called.
import { beforeAll, expect, test } from "bun:test";
import { parseString } from "xml2js";
import { installDomShim } from "../src/cli/canvas.ts";
import { getExporterByType, renderExporter } from "../src/cli/exporter.ts";
import type { IPackedRect } from "../src/client/types.ts";

beforeAll(installDomShim);

// A quote, a backslash (legal outside Windows), XML markup, and the "/" and "=" of a folder name.
const SPRITE = 'ui=1/a "b" \\c & <d>.png';
const SHEET = 'my "atlas" & co';

function render(type: string): string {
  const rect: IPackedRect = { name: SPRITE, file: SPRITE, frame: { x: 0, y: 0, w: 4, h: 4 }, spriteSourceSize: { x: 0, y: 0, w: 4, h: 4 }, sourceSize: { w: 4, h: 4 }, rotated: false, trimmed: false };
  return renderExporter(getExporterByType(type)!, [rect], { imageName: SHEET, imageFile: `${SHEET}.png`, textureFormat: "png", imageWidth: 4, imageHeight: 4, prependFolderName: true });
}

test.each(["JSON (hash)", "JSON (array)", "Phaser 3", "UnrealEngine", "Godot (atlas)", "Godot (tileset)", "Egret2D"])("%s: any sprite and sheet name is read back from strict JSON", (type) => {
  const strings: string[] = [];
  JSON.parse(render(type), (key, value: unknown) => {
    strings.push(key);
    if (typeof value === "string") strings.push(value);
    return value;
  });
  expect(strings).toContain(SPRITE);
  expect(strings).toContain(type === "Egret2D" ? SHEET : `${SHEET}.png`);
});

test.each(["XML", "Starling", "cocos2d", "UIKit"])("%s: any sprite and sheet name is read back from well-formed XML", (type) => {
  let document: unknown;
  parseString(render(type), (err, result: unknown) => {
    if (err) throw err;
    document = result;
  });
  const strings: string[] = [];
  JSON.stringify(document, (_key, value: unknown) => {
    if (typeof value === "string") strings.push(value);
    return value;
  });
  expect(strings).toContain(SPRITE);
  expect(strings.some((value) => value.startsWith(SHEET))).toBeTruthy();
});
