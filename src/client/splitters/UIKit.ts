import Splitter, { type SplitterCheckCallback, type SplitterSplitCallback } from "./Splitter.ts";
import type { ISplitItem, ISplitOptions } from "../types.ts";

type PlistParse = (typeof import("plist"))["parse"];

let parserPromise: Promise<PlistParse> | null = null;

/**
 * Loads the plist parser on demand and caches the result, so the parser stays
 * out of the initial bundle. Concurrent callers share one chunk load. A
 * rejected load resets the cache so a transient chunk failure can be retried
 * by the next call.
 */
function loadPlistParser(): Promise<PlistParse> {
  if (!parserPromise) {
    const pending = import("plist").then((module) => module.parse);
    parserPromise = pending;
    pending.catch(() => {
      if (parserPromise === pending) parserPromise = null;
    });
  }
  return parserPromise;
}

/** A frame entry of a UIKit plist atlas. Fields may be missing in malformed data. */
interface IUIKitFrame {
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  oX?: number;
  oY?: number;
  oW?: number;
  oH?: number;
}

/** A parsed UIKit plist atlas. */
interface IUIKitAtlas {
  frames: Record<string, IUIKitFrame>;
}

/** Splits a UIKit (plist) sheet descriptor. */
export default class UIKit extends Splitter {
  static check(data: string, cb: SplitterCheckCallback): void {
    // A matching result requires a frames key, which cannot exist unless the
    // literal string is present; answer synchronously without loading the
    // parser.
    if (data.indexOf("frames") === -1) {
      cb(false);
      return;
    }

    loadPlistParser().then(
      (parsePlist) => {
        try {
          const atlas = parsePlist(data) as unknown as IUIKitAtlas;

          if (atlas && atlas.frames) {
            const names = Object.keys(atlas.frames);
            const frame = atlas.frames[names[0]];

            if (!frame) {
              cb(false);
              return;
            }

            cb(
              frame.x !== undefined &&
                frame.y !== undefined &&
                frame.w !== undefined &&
                frame.h !== undefined &&
                frame.oX !== undefined &&
                frame.oY !== undefined &&
                frame.oW !== undefined &&
                frame.oH !== undefined,
            );
          }

          cb(false);
        } catch (e) {
          cb(false);
        }
      },
      () => cb(false),
    );
  }

  static split(data: string, options: ISplitOptions, cb: SplitterSplitCallback): void {
    const res: ISplitItem[] = [];

    loadPlistParser().then(
      (parsePlist) => {
        try {
          const atlas = parsePlist(data) as unknown as IUIKitAtlas;
          const names = Object.keys(atlas.frames);

          for (const name of names) {
            const item = atlas.frames[name];

            const trimmed = item.w! < item.oW! || item.h! < item.oH!;

            res.push({
              name: Splitter.fixFileName(name),
              frame: {
                x: item.x!,
                y: item.y!,
                w: item.w!,
                h: item.h!,
              },
              spriteSourceSize: {
                x: item.oX!,
                y: item.oY!,
                w: item.w!,
                h: item.h!,
              },
              sourceSize: {
                w: item.oW!,
                h: item.oH!,
              },
              trimmed: trimmed,
              rotated: false,
            });
          }
        } catch (e) {
          // Ignore malformed data; return the entries collected so far.
        }

        cb(res);
      },
      () => {
        // The parser chunk could not be loaded; mirror the malformed-data path.
        cb(res);
      },
    );
  }

  static get type(): string {
    return "UIKit";
  }
}
