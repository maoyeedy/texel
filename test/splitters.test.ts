import { describe, expect, test } from "bun:test";
import XML from "../src/client/splitters/XML.ts";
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
