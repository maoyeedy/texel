// Saving an export straight into a folder the user picks.

import type { IExportFile } from "../../types.ts";
import { getFileSystemAccessWindow, type IFileSystemDirectoryHandle, type IFileSystemFileHandle, type IFileSystemWritable } from "./FileSystem.ts";

const reason = (e: unknown): string => (e instanceof Error ? e.message : String(e));

class Folder {
  static isSupported(): boolean {
    return typeof getFileSystemAccessWindow()?.showDirectoryPicker === "function";
  }

  /** Must run right on a click. Null when the user closes the dialog or refuses the permission. */
  static async pick(): Promise<IFileSystemDirectoryHandle | null> {
    try {
      const dir = await getFileSystemAccessWindow()!.showDirectoryPicker!({ mode: "readwrite" });
      const permission = await dir.requestPermission?.({ mode: "readwrite" });
      return permission === undefined || permission === "granted" ? dir : null;
    } catch (e) {
      if (e instanceof DOMException && (e.name === "AbortError" || e.name === "NotAllowedError")) return null;
      throw e;
    }
  }

  /** The file of this name, or null when there is none. */
  static async find(dir: IFileSystemDirectoryHandle, name: string): Promise<IFileSystemFileHandle | null> {
    try {
      return await dir.getFileHandle(name);
    } catch (e) {
      if (e instanceof DOMException && e.name === "NotFoundError") return null;
      throw new Error(`Can't read ${name}: ${reason(e)}`, { cause: e });
    }
  }

  static async read(dir: IFileSystemDirectoryHandle, name: string): Promise<Uint8Array | undefined> {
    const handle = await Folder.find(dir, name);
    if (!handle) return undefined;
    try {
      return new Uint8Array(await (await handle.getFile()).arrayBuffer());
    } catch (e) {
      throw new Error(`Can't read ${name}: ${reason(e)}`, { cause: e });
    }
  }

  /**
   * Opens and writes every file before it closes the first: the browser swaps the new content in on close, so an
   * earlier failure changes nothing. Names the files that were finished, and the one that failed.
   */
  static async write(dir: IFileSystemDirectoryHandle, files: (IExportFile & { isNew: boolean })[]): Promise<{ written: string[]; failed?: { name: string; reason: string } }> {
    const open: { name: string; writable?: IFileSystemWritable }[] = [];
    const written: string[] = [];
    let name = "";

    try {
      for (const file of files) {
        name = file.name;
        const found = await Folder.find(dir, name);
        if (found && file.isNew) throw new Error("Another program has just made a file of this name.");
        const handle = found ?? (await dir.getFileHandle(name, { create: true }));
        // Listed before it opens: a new file is there already, still empty.
        const entry: (typeof open)[number] = { name };
        open.push(entry);
        entry.writable = await handle.createWritable();
      }
      for (const [ix, file] of files.entries()) {
        name = file.name;
        await open[ix].writable!.write(file.base64 ? Uint8Array.from(atob(file.content), (char) => char.charCodeAt(0)) : file.content);
      }
      for (const entry of open) {
        name = entry.name;
        await entry.writable!.close();
        written.push(name);
      }
      return { written };
    } catch (e) {
      for (const [ix, entry] of open.entries()) {
        if (ix < written.length) continue;
        await entry.writable?.abort().catch(() => {});
        if (files[ix].isNew) await dir.removeEntry(entry.name).catch(() => {});
      }
      return { written, failed: { name, reason: reason(e) } };
    }
  }
}

export default Folder;
