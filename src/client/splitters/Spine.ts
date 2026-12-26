import Splitter, { type SplitterCheckCallback, type SplitterSplitCallback } from "./Splitter.ts";
import type { IFrame, ISourceSize, ISplitItem, ISplitOptions, ISpriteSourceSize } from "../types.ts";

/** A spine atlas item, built incrementally while parsing. */
interface ISpineItem {
  name: string;
  rotated?: boolean;
  frame?: Partial<IFrame>;
  sourceSize?: Partial<ISourceSize>;
  offset?: { x?: number; y?: number };
  spriteSourceSize?: ISpriteSourceSize;
  trimmed?: boolean;
}

/** Splits a Spine atlas descriptor. */
export default class Spine extends Splitter {
  static check(data: string, cb: SplitterCheckCallback): void {
    const lines = data.split("\n") as (string | undefined)[];

    if (lines[0] === undefined || String(lines[0]).trim() !== "") cb(false);

    if (String(lines[lines.length - 1]).trim() !== "") cb(false);

    cb((lines[2] && lines[2].trim().indexOf("size:") === 0) as boolean);
  }

  static finalizeItem(item: ISpineItem): ISplitItem {
    if (item.offset) {
      item.spriteSourceSize = {
        x: item.offset.x!,
        // Spine counts the stripped pixels from the bottom edge.
        y: item.sourceSize!.h! - item.offset.y! - item.frame!.h!,
        w: item.frame!.w!,
        h: item.frame!.h!,
      };
    } else {
      item.spriteSourceSize = { x: 0, y: 0, w: item.frame!.w!, h: item.frame!.h! };
    }

    item.trimmed = item.frame!.w !== item.sourceSize!.w || item.frame!.h !== item.sourceSize!.h;

    return item as ISplitItem;
  }

  static split(data: string, options: ISplitOptions, cb: SplitterSplitCallback): void {
    const res: ISplitItem[] = [];

    const lines = data.split("\n");

    let currentItem: ISpineItem | null = null;

    for (let i = 6; i < lines.length; i++) {
      let line = lines[i];

      if (!line) continue;

      if (line[0].trim()) {
        if (currentItem) {
          res.push(Spine.finalizeItem(currentItem));
        }

        currentItem = { name: Splitter.fixFileName(line.trim()) };
      } else {
        line = line.trim();
        const parts = line.split(":");
        const name = parts[0].trim();
        const val = parts[1].trim();

        const valParts = val.split(",");
        valParts[0] = valParts[0].trim();

        if (valParts[1]) valParts[1] = valParts[1].trim();

        const item = currentItem!;

        switch (name) {
          case "rotate":
            item.rotated = val === "true";
            break;
          case "xy":
            if (!item.frame) item.frame = {};
            item.frame.x = parseInt(valParts[0]);
            item.frame.y = parseInt(valParts[1]);
            break;
          case "size":
            if (!item.frame) item.frame = {};
            item.frame.w = parseInt(valParts[0]);
            item.frame.h = parseInt(valParts[1]);
            break;
          case "orig":
            if (!item.sourceSize) item.sourceSize = {};
            item.sourceSize.w = parseInt(valParts[0]);
            item.sourceSize.h = parseInt(valParts[1]);
            break;
          case "offset":
            if (!item.offset) item.offset = {};
            item.offset.x = parseInt(valParts[0]);
            item.offset.y = parseInt(valParts[1]);
            break;
        }
      }
    }

    if (currentItem) {
      res.push(Spine.finalizeItem(currentItem));
    }

    cb(res);
  }

  static get type(): string {
    return "Spine";
  }

  static get inverseRotation(): boolean {
    return true;
  }
}
