import Grid from './Grid.ts';
import JsonHash from './JsonHash.ts';
import JsonArray from './JsonArray.ts';
import XML from './XML.ts';
import UIKit from './UIKit.ts';
import Spine from './Spine.ts';
import type { SplitterClass } from './Splitter.ts';

const list: SplitterClass[] = [
  Grid,
  JsonHash,
  JsonArray,
  XML,
  UIKit,
  Spine
];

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
