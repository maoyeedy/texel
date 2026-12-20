import Splitter, { type SplitterCheckCallback, type SplitterSplitCallback } from "./Splitter.ts";
import type { ISplitItem, ISplitOptions } from "../types.ts";

/** Splits a texture into a uniform grid of sprites. */
export default class Grid extends Splitter {
  static check(data: string, cb: SplitterCheckCallback): void {
    cb(true);
  }

  static split(data: string, options: ISplitOptions, cb: SplitterSplitCallback): void {
    const res: ISplitItem[] = [];

    const fw = options.width + options.padding * 2;
    const fh = options.height + options.padding * 2;

    const cols = Math.floor(options.textureWidth / fw);
    const rows = Math.floor(options.textureHeight / fh);

    const nc = cols * rows + "";

    let ix = 0;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        let name = ix + "";
        while (name.length < nc.length) name = "0" + name;

        res.push({
          name: Splitter.fixFileName(name),
          frame: {
            x: x * fw + options.padding,
            y: y * fh + options.padding,
            w: options.width,
            h: options.height,
          },
          spriteSourceSize: {
            x: 0,
            y: 0,
            w: options.width,
            h: options.height,
          },
          sourceSize: {
            w: options.width,
            h: options.height,
          },
          trimmed: false,
          rotated: false,
        });

        ix++;
      }
    }

    cb(res);
  }

  static get type(): string {
    return "Grid";
  }
}
