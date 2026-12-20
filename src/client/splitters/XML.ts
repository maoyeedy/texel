import Splitter, { type SplitterCheckCallback, type SplitterSplitCallback } from "./Splitter.ts";
import type { ISplitItem, ISplitOptions } from "../types.ts";

import xmlParser from "xml2js";

/** Splits an XML (TextureAtlas) sheet descriptor. */
export default class XML extends Splitter {
  static check(data: string, cb: SplitterCheckCallback): void {
    try {
      xmlParser.parseString(data, (err, atlas) => {
        if (err) {
          cb(false);
          return;
        }

        cb(atlas.TextureAtlas && Array.isArray(atlas.TextureAtlas.sprite));
      });
    } catch (e) {
      cb(false);
    }
  }

  static split(data: string, options: ISplitOptions, cb: SplitterSplitCallback): void {
    const res: ISplitItem[] = [];

    try {
      xmlParser.parseString(data, (err, atlas) => {
        if (err) {
          cb(res);
          return;
        }

        const list = atlas.TextureAtlas.sprite;

        for (let item of list) {
          item = item["$"];

          item.x *= 1;
          item.y *= 1;
          item.w *= 1;
          item.h *= 1;
          item.oX *= 1;
          item.oY *= 1;
          item.oW *= 1;
          item.oH *= 1;

          const trimmed = item.w < item.oW || item.h < item.oH;

          res.push({
            name: Splitter.fixFileName(item.n),
            frame: {
              x: item.x,
              y: item.y,
              w: item.w,
              h: item.h,
            },
            spriteSourceSize: {
              x: item.oX,
              y: item.oY,
              w: item.w,
              h: item.h,
            },
            sourceSize: {
              w: item.oW,
              h: item.oH,
            },
            rotated: item.r === "y",
            trimmed: trimmed,
          });
        }

        cb(res);
      });
    } catch (e) {
      // Ignore malformed data; return the entries collected so far.
    }

    cb(res);
  }

  static get type(): string {
    return "XML";
  }
}
