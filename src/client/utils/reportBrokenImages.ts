import { Observer, GLOBAL_EVENT } from "../Observer.ts";

/**
 * Drops images the browser could not decode ("complete" is true for them too)
 * and names them in one message, together with files that could not be read.
 */
export function reportBrokenImages(loaded: Record<string, HTMLImageElement>, unreadable: string[] = []): void {
  const broken = [...unreadable];
  for (const name of Object.keys(loaded)) {
    if (loaded[name].naturalWidth === 0) {
      broken.push(name);
      delete loaded[name];
    }
  }
  if (broken.length) Observer.emit(GLOBAL_EVENT.SHOW_MESSAGE, `Skipped, not a readable image: ${broken.join(", ")}`);
}
