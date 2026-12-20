import Grid from "./Grid.ts";
import JsonHash from "./JsonHash.ts";
import JsonArray from "./JsonArray.ts";
import XML from "./XML.ts";
import UIKit from "./UIKit.ts";
import Spine from "./Spine.ts";
import type { SplitterClass } from "./Splitter.ts";

/** All available sheet splitter implementations, in display order. */
const list: SplitterClass[] = [Grid, JsonHash, JsonArray, XML, UIKit, Spine];

/**
 * Finds a splitter class by its type name.
 * @param type - The splitter type string (e.g., "Grid", "JSON (hash)").
 * @returns The splitter class, or null if not found.
 */
function getSplitterByType(type: string): SplitterClass | null {
  for (const item of list) {
    if (item.type === type) {
      return item;
    }
  }
  return null;
}

function getSplitterByData(data: string, cb?: ((splitter: SplitterClass) => void) | null): SplitterClass {
  for (const item of list) {
    if (item.type !== Grid.type) {
      item.check(data, (checked) => {
        if (checked) {
          if (cb) {
            cb(item);
            cb = null;
          }
        }
      });
    }
  }

  return getDefaultSplitter();
}

function getDefaultSplitter(): SplitterClass {
  return Grid;
}

export { getSplitterByType, getSplitterByData, getDefaultSplitter };
export default list;
