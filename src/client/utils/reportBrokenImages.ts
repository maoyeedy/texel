import { Observer, GLOBAL_EVENT } from "../Observer.ts";

export function brokenImagesNotice(names: string[]): string {
  return `Skipped, not a readable image: ${names.join(", ")}`;
}

/** What a loader does with the names it skipped, unless its caller has more to say about the same files. */
export function showBrokenImages(names: string[]): void {
  Observer.emit(GLOBAL_EVENT.SHOW_MESSAGE, brokenImagesNotice(names));
}

/**
 * Drops images the browser could not decode ("complete" is true for them too)
 * and reports them together with files that could not be read.
 */
export function reportBrokenImages(loaded: Record<string, HTMLImageElement>, unreadable: string[] = [], report: (names: string[]) => void = showBrokenImages): void {
  const broken = [...unreadable];
  for (const name of Object.keys(loaded)) {
    if (loaded[name].naturalWidth === 0) {
      broken.push(name);
      delete loaded[name];
    }
  }
  if (broken.length) report(broken);
}
