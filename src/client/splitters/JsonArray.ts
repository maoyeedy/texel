import Splitter, { type SplitterCheckCallback, type SplitterSplitCallback } from "./Splitter.ts";
import type { ISplitItem, ISplitOptions } from "../types.ts";

/** A frame entry of a JSON (array) sheet descriptor. */
interface IJsonArrayFrame extends ISplitItem {
  filename: string;
}

/** Shape of a JSON (array) sheet descriptor. */
interface IJsonArraySheet {
  frames: IJsonArrayFrame[];
}

/** Splits a JSON (array) sheet descriptor. */
export default class JsonArray extends Splitter {
  static check(data: string, cb: SplitterCheckCallback): void {
    try {
      const json = JSON.parse(data) as IJsonArraySheet;
      cb(json && json.frames && Array.isArray(json.frames));
    } catch (e) {
      cb(false);
    }
  }

  static split(data: string, options: ISplitOptions, cb: SplitterSplitCallback): void {
    const res: ISplitItem[] = [];

    try {
      const json = JSON.parse(data) as IJsonArraySheet;

      for (const item of json.frames) {
        item.name = Splitter.fixFileName(item.filename);
        res.push(item);
      }
    } catch (e) {
      // Ignore malformed data; return the entries collected so far.
    }

    cb(res);
  }

  static get type(): string {
    return "JSON (array)";
  }
}
