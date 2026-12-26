import { describe, expect, test } from "bun:test";
import XML from "../src/client/splitters/XML.ts";
import UIKit from "../src/client/splitters/UIKit.ts";
import type { SplitterClass } from "../src/client/splitters/Splitter.ts";
import type { ISplitOptions } from "../src/client/types.ts";

const options: ISplitOptions = { width: 32, height: 32, padding: 0, textureWidth: 64, textureHeight: 64 };

const VALID_XML = '<?xml version="1.0"?><TextureAtlas imagePath="sheet.png"><sprite n="hero.png" x="0" y="0" w="16" h="16" oX="0" oY="0" oW="16" oH="16" r="n"/></TextureAtlas>';

/** Runs XML.split and collects the item count of every callback invocation. */
function splitCalls(xml: string): Promise<number[]> {
  return new Promise((resolve) => {
    const calls: number[] = [];
    XML.split(xml, options, (items) => {
      calls.push(items.length);
      // xml2js answers synchronously, so a duplicate invocation lands in the
      // same tick; settle one tick later to observe it.
      setTimeout(() => resolve(calls), 50);
    });
  });
}

describe("XML splitter", () => {
  const cases: Array<{ name: string; xml: string; expected: number[] }> = [
    { name: "valid TextureAtlas data", xml: VALID_XML, expected: [1] },
    { name: "malformed XML", xml: "<TextureAtlas><sprite n=", expected: [0] },
  ];

  test.each(cases)("split answers the callback exactly once: $name", async ({ xml, expected }) => {
    expect(await splitCalls(xml)).toEqual(expected);
  });
});

test("XML splitter: a sprite without the optional trim attributes is its own full size", async () => {
  const xml = '<TextureAtlas imagePath="sheet.png"><sprite n="h.png" x="2" y="3" w="16" h="8" pX="0.5" pY="0.5"/></TextureAtlas>';
  const items = await new Promise((resolve) => XML.split(xml, options, resolve));
  expect(items).toEqual([
    {
      name: "h.png",
      frame: { x: 2, y: 3, w: 16, h: 8 },
      spriteSourceSize: { x: 0, y: 0, w: 16, h: 8 },
      sourceSize: { w: 16, h: 8 },
      rotated: false,
      trimmed: false,
    },
  ]);
});

/** Runs a checker and collects every answer it gives, settling one tick later. */
function checkCalls(checker: SplitterClass, data: string): Promise<boolean[]> {
  return new Promise((resolve) => {
    const calls: boolean[] = [];
    checker.check(data, (matched) => {
      calls.push(matched);
      // Lazy parsers answer asynchronously; settle one tick later so a
      // duplicate answer in the same batch is observed.
      setTimeout(() => resolve(calls), 50);
    });
  });
}

const COMPLETE_PLIST = `<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0">
<dict>
<key>frames</key>
<dict>
<key>hero.png</key>
<dict>
<key>x</key><integer>0</integer>
<key>y</key><integer>0</integer>
<key>w</key><integer>16</integer>
<key>h</key><integer>16</integer>
<key>oX</key><integer>0</integer>
<key>oY</key><integer>0</integer>
<key>oW</key><integer>16</integer>
<key>oH</key><integer>16</integer>
</dict>
</dict>
</dict>
</plist>`;

const INCOMPLETE_PLIST = `<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0">
<dict>
<key>frames</key>
<dict>
<key>hero.png</key>
<dict>
<key>x</key><integer>0</integer>
<key>y</key><integer>0</integer>
</dict>
</dict>
</dict>
</plist>`;

describe("UIKit splitter", () => {
  const cases: Array<{ name: string; data: string; expected: boolean[] }> = [
    { name: "complete frame plist", data: COMPLETE_PLIST, expected: [true] },
    { name: "incomplete frame plist", data: INCOMPLETE_PLIST, expected: [false] },
    { name: "malformed plist containing the frames key", data: "<plist><dict><key>frames</key>", expected: [false] },
    { name: "data without the frames key", data: "<plist><dict/></plist>", expected: [false] },
  ];

  test.each(cases)("check answers exactly once: $name", async ({ data, expected }) => {
    expect(await checkCalls(UIKit, data)).toEqual(expected);
  });
});
