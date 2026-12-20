import type { ISplitItem, ISplitOptions } from "../types.ts";

/** Callback receiving whether the data matches a splitter format. */
export type SplitterCheckCallback = (matches: boolean) => void;

/** Callback receiving the items produced by a split. */
export type SplitterSplitCallback = (items: ISplitItem[]) => void;

/**
 * Base class for sheet splitters.
 * A splitter detects a sheet descriptor format (check) and turns it
 * into a list of sprite items (split).
 */
export default class Splitter {
  static check(data: string, cb: SplitterCheckCallback): void {}

  static split(data: string, options: ISplitOptions, cb: SplitterSplitCallback): void {}

  static get type(): string {
    return "Default";
  }

  static fixFileName(name: string): string {
    const validExts = ["png", "jpg", "jpeg"];
    const ext = name.split(".").pop()!.toLowerCase();

    if (validExts.indexOf(ext) < 0) name += ".png";

    return name;
  }

  static get inverseRotation(): boolean {
    return false;
  }
}

/** Static side of a splitter class. */
export type SplitterClass = typeof Splitter;
