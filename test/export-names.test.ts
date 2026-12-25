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

function render(type: string, sprite: string = SPRITE, sheet: string = SHEET): string {
  const rect: IPackedRect = { name: sprite, file: sprite, frame: { x: 0, y: 0, w: 4, h: 4 }, spriteSourceSize: { x: 0, y: 0, w: 4, h: 4 }, sourceSize: { w: 4, h: 4 }, rotated: false, trimmed: false };
  return renderExporter(getExporterByType(type)!, [rect], { imageName: sheet, imageFile: `${sheet}.png`, textureFormat: "png", imageWidth: 4, imageHeight: 4, prependFolderName: true });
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

// Neither format is HTML. Spine and the Unity importer read the rest of the line; a CSS url() is a URL.
const ODD_SHEET = "a \"b\" (c) & 'd'=e#1";

test.each([
  { type: "Spine", line: `a "b" (c) & 'd'=e#1.png` },
  { type: "Unity3D", line: `:texture=a "b" (c) & 'd'=e#1.png` },
])("$type: the sheet file name is written as it is", ({ type, line }) => {
  expect(render(type, "s.png", ODD_SHEET).split("\n")).toContain(line);
});

test.each(["css (modern)", "css (old)"])("%s: the sheet file name is a valid unquoted url()", (type) => {
  expect(render(type, "s.png", ODD_SHEET)).toContain("background:url(a%20%22b%22%20%28c%29%20&%20%27d%27=e%231.png) no-repeat");
});

const XML_TYPES = ["XML", "Starling", "cocos2d", "UIKit"];

test.each(XML_TYPES)("%s: tab, newline and CR in a name are written as references, so a parser reads them back", (type) => {
  const output = render(type, "a\tb\nc\rd", "e\tf\ng\rh");
  expect(output).toContain("a&#9;b&#10;c&#13;d");
  expect(output).toContain("e&#9;f&#10;g&#13;h");
});

test.each(XML_TYPES)("%s: a name that XML cannot hold fails the export and is named", (type) => {
  for (const char of ["\u0000", "\u0001", "\u000b", "\u001b", "\ud800", "\ufffe"]) {
    expect(() => render(type, `bad${char}name.png`)).toThrow(/bad.*name\.png.*XML cannot hold/);
    expect(() => render(type, "s.png", `bad${char}sheet`)).toThrow(/bad.*sheet.*XML cannot hold/);
  }
});

// A user writes class="<name as listed>". HTML splits that at whitespace, so such a name is selected by all its parts.
test.each([
  { name: "coin.png", selector: ".coin\\.png" },
  { name: "dir/a:b#c", selector: ".dir\\/a\\:b\\#c" },
  { name: "1up", selector: ".\\31 up" },
  { name: "-2x", selector: ".-\\32 x" },
  { name: "-", selector: ".\\-" },
  { name: "h\u00e9ros_2-b", selector: ".h\u00e9ros_2-b" },
  { name: "a\u0001b", selector: ".a\\1 b" },
  { name: "hero run.png", selector: ".hero.run\\.png" },
  { name: " 2  up ", selector: ".\\32 .up" },
])("css: the selector for $name is $selector", ({ name, selector }) => {
  for (const type of ["css (modern)", "css (old)"]) expect(render(type, name)).toContain(`\n${selector} { `);
});
