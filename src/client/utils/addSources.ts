// What a drop or a picker hands in: images and ZIPs are loaded, everything else is named.

import { Observer, GLOBAL_EVENT } from "../Observer.ts";
import type { IImageMap } from "../types.ts";
import LocalImagesLoader from "./LocalImagesLoader.ts";
import { addKeepingBoth } from "./mergeImages.ts";
import { brokenImagesNotice } from "./reportBrokenImages.ts";
import ZipLoader from "./ZipLoader.ts";

/** A file with its path inside the dropped or picked folder; the path becomes the sprite's name. */
export interface ISource {
  file: File;
  path: string;
}

const IMAGE = /\.(png|jpe?g|gif)$/i;
const ZIP = /\.zip$/i;
/** What the system or an archiver leaves in folders: not worth naming. */
const JUNK = /(^|\/)(\.[^/]*|thumbs\.db|desktop\.ini|__MACOSX)(\/|$)/i;

export function sortSources(sources: ISource[]): { images: ISource[]; zips: File[]; skipped: string[] } {
  const images: ISource[] = [];
  const zips: File[] = [];
  const skipped: string[] = [];
  for (const source of sources) {
    if (JUNK.test(source.path)) continue;
    if (IMAGE.test(source.path)) images.push(source);
    else if (ZIP.test(source.path)) zips.push(source.file);
    else skipped.push(source.path);
  }
  return { images, zips, skipped };
}

/** Loads the images and ZIPs and says in one message what was left out. */
export async function loadSources(sources: ISource[], unreadable: string[] = []): Promise<IImageMap> {
  const { images, zips, skipped } = sortSources(sources);
  const broken: string[] = [];
  const report = (names: string[]): void => void broken.push(...names);
  let data: IImageMap = {};

  if (images.length || zips.length) {
    Observer.emit(GLOBAL_EVENT.SHOW_SHADER);

    const files = images.map(({ file, path }) => Object.assign(file, { relativePath: path }));
    const local = Object.assign(new LocalImagesLoader(), { report });
    data = await new Promise<IImageMap>((resolve) => local.load(files, null, resolve));
    for (const zip of zips) {
      const loader = Object.assign(new ZipLoader(), { report });
      const unpacked = await new Promise<IImageMap>((resolve) => loader.load(zip, null, resolve));
      for (const [name, image] of Object.entries(unpacked)) addKeepingBoth(data, name, image, unpacked);
    }

    Observer.emit(GLOBAL_EVENT.HIDE_SHADER);
  }

  reportSkipped(skipped, unreadable, broken);
  return data;
}

/** Files of another kind alone are a note in the status bar; a file that should have loaded gets a dialog. */
function reportSkipped(skipped: string[], unreadable: string[], broken: string[]): void {
  const parts: string[] = [];
  if (skipped.length) parts.push(`Skipped, not an image or ZIP: ${skipped.join(", ")}`);
  if (unreadable.length) parts.push(`Skipped, could not be read: ${unreadable.join(", ")}`);
  if (broken.length) parts.push(brokenImagesNotice(broken));
  if (!parts.length) return;

  const text = parts.length > 1 ? parts.map((part) => `${part}.`).join(" ") : parts[0];
  if (unreadable.length || broken.length) Observer.emit(GLOBAL_EVENT.SHOW_MESSAGE, text);
  else Observer.emit(GLOBAL_EVENT.SHOW_STATUS, { text, kind: "warn" });
}

/** Every file of a drop, folders walked to the bottom. What cannot be read is named in `unreadable`. */
export function droppedFiles(items: ArrayLike<DataTransferItem>, unreadable: string[] = []): Promise<ISource[]> {
  // Both have to be taken while the event is handled. A file that is not on disk has no entry.
  const entries: FileSystemEntry[] = [];
  const loose: ISource[] = [];
  for (const item of Array.from(items)) {
    const entry = item.webkitGetAsEntry();
    if (entry) entries.push(entry);
    else {
      const file = item.getAsFile();
      if (file) loose.push({ file, path: file.name });
    }
  }
  return entryFiles(entries, unreadable).then((found) => [...found, ...loose]);
}

async function entryFiles(entries: readonly FileSystemEntry[], unreadable: string[], folder: string = ""): Promise<ISource[]> {
  const found: ISource[] = [];
  for (const entry of entries) {
    const path = `${folder}${entry.name}`;
    try {
      if (entry.isFile) {
        const file = await new Promise<File>((resolve, reject) => (entry as FileSystemFileEntry).file(resolve, reject));
        found.push({ file, path });
      } else {
        const reader = (entry as FileSystemDirectoryEntry).createReader();
        // The reader hands out its entries in batches until one is empty.
        for (;;) {
          const batch = await new Promise<FileSystemEntry[]>((resolve, reject) => reader.readEntries(resolve, reject));
          if (!batch.length) break;
          found.push(...(await entryFiles(batch, unreadable, `${path}/`)));
        }
      }
    } catch {
      if (!JUNK.test(path)) unreadable.push(path);
    }
  }
  return found;
}
