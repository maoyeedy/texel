// What a drop or a picker hands in: images and ZIPs are loaded, everything else is named.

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

/** Every file of a drop, folders walked to the bottom. */
export function droppedFiles(items: ArrayLike<DataTransferItem>): Promise<ISource[]> {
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
  return entryFiles(entries).then((found) => [...found, ...loose]);
}

async function entryFiles(entries: readonly FileSystemEntry[], folder: string = ""): Promise<ISource[]> {
  const found: ISource[] = [];
  for (const entry of entries) {
    const path = `${folder}${entry.name}`;
    if (entry.isFile) {
      const file = await new Promise<File>((resolve, reject) => (entry as FileSystemFileEntry).file(resolve, reject));
      found.push({ file, path });
    } else {
      const reader = (entry as FileSystemDirectoryEntry).createReader();
      // The reader hands out its entries in batches until one is empty.
      for (;;) {
        const batch = await new Promise<FileSystemEntry[]>((resolve, reject) => reader.readEntries(resolve, reject));
        if (!batch.length) break;
        found.push(...(await entryFiles(batch, `${path}/`)));
      }
    }
  }
  return found;
}
