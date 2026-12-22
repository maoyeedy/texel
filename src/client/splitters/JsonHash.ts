import Splitter, { type SplitterCheckCallback, type SplitterSplitCallback } from "./Splitter.ts";
import type { ISplitItem, ISplitOptions } from "../types.ts";

/** Shape of a JSON (hash) sheet descriptor. */
interface IJsonHashSheet {
  frames: Record<string, ISplitItem>;
}

/** Splits a JSON (hash) sheet descriptor. */
export default class JsonHash extends Splitter {
  static check(data: string, cb: SplitterCheckCallback): void {
    try {
      const json = JSON.parse(data) as IJsonHashSheet;
      cb(json && json.frames && !Array.isArray(json.frames));
    } catch (e) {
      cb(false);
    }
  }

  static split(data: string, options: ISplitOptions, cb: SplitterSplitCallback): void {
    const res: ISplitItem[] = [];

    try {
      const json = JSON.parse(data) as IJsonHashSheet;

      const names = Object.keys(json.frames);

      for (const name of names) {
        const item = json.frames[name];

        item.name = Splitter.fixFileName(name);
        res.push(item);
      }
    } catch (e) {
      // Ignore malformed data; return the entries collected so far.
    }

    cb(res);
  }

  static get type(): string {
    return "JSON (hash)";
  }
}
