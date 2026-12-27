// Web platform file system implementation.
// Uses <input> elements and the File System Access API where available.
// Every API is feature-detected: unsupported browsers degrade gracefully
// and no method throws on unsupported platforms.

const IMAGES_EXT = ["jpg", "jpeg", "png", "gif", "webp"];

/** Persisted image metadata. Binary image data is not persisted. */
export interface IImageMeta {
  name: string;
  width: number;
  height: number;
}

/** Loaded image element with web platform metadata attached. */
export type WebImageElement = HTMLImageElement & {
  _base64?: string;
  fsPath?: { name: string; path: string; folder: string };
};

/** Map of loaded images keyed by file name. */
export type WebImageMap = Record<string, WebImageElement>;

// Minimal File System Access API surface (not yet part of lib.dom).

export interface IFilePickerAccept {
  mimeType: string;
  extensions?: string[];
}

export interface IFilePickerOptions {
  types?: IFilePickerAccept[];
  multiple?: boolean;
  suggestedName?: string;
}

export interface IFileSystemWritable {
  write(data: string): Promise<void>;
  close(): Promise<void>;
}

export interface IFileSystemFileHandle {
  kind: "file";
  name: string;
  getFile(): Promise<File>;
  createWritable(): Promise<IFileSystemWritable>;
}

export interface IFileSystemDirectoryHandle {
  kind: "directory";
  name: string;
  values(): AsyncIterableIterator<IFileSystemFileHandle | IFileSystemDirectoryHandle>;
}

export interface IFileSystemAccessWindow extends Window {
  showOpenFilePicker?(options?: IFilePickerOptions): Promise<IFileSystemFileHandle[]>;
  showSaveFilePicker?(options?: IFilePickerOptions): Promise<IFileSystemFileHandle>;
  showDirectoryPicker?(options?: IFilePickerOptions): Promise<IFileSystemDirectoryHandle>;
}

/** Window with File System Access API hooks, or null outside the browser. */
export function getFileSystemAccessWindow(): IFileSystemAccessWindow | null {
  if (typeof window === "undefined") return null;
  return window;
}

interface IPendingImage {
  name: string;
  folder: string;
  file: File;
}

class FileSystem {
  private static placeholderUrl: string | null = null;

  /** Lets the user pick images; calls callback with the loaded image map. */
  static addImages(callback?: (images?: WebImageMap) => void): void {
    FileSystem.pickFiles(false, (files) => {
      const items: IPendingImage[] = [];

      for (const file of files) {
        if (FileSystem.isImageName(file.name)) {
          items.push({ name: file.name, folder: "", file: file });
        }
      }

      if (!items.length) {
        if (callback) callback();
        return;
      }

      FileSystem.filesToImages(items, (images) => {
        if (callback) callback(images);
      });
    });
  }

  /** Lets the user pick a folder of images; calls callback with the loaded image map. */
  static addFolder(callback?: (images?: WebImageMap) => void): void {
    const w = getFileSystemAccessWindow();

    if (w && typeof w.showDirectoryPicker === "function") {
      w.showDirectoryPicker()
        .then((dir) => {
          const items: IPendingImage[] = [];
          return FileSystem.collectDirectoryItems(dir, dir.name + "/", dir.name, items).then(() => items);
        })
        .then((items) => {
          FileSystem.filesToImages(items, (images) => {
            if (callback) callback(images);
          });
        })
        .catch(() => {
          // User cancelled the directory picker.
          if (callback) callback();
        });
      return;
    }

    // Fallback: webkitdirectory file input.
    FileSystem.pickFiles(true, (files) => {
      const items: IPendingImage[] = [];

      for (const file of files) {
        const relPath = file.webkitRelativePath || file.name;

        if (FileSystem.isImageName(relPath)) {
          const parts = relPath.split("/");
          items.push({ name: relPath, folder: parts.length > 1 ? parts[0] : "", file: file });
        }
      }

      if (!items.length) {
        if (callback) callback();
        return;
      }

      FileSystem.filesToImages(items, (images) => {
        if (callback) callback(images);
      });
    });
  }

  /**
   * Picks a folder and returns its name.
   * showDirectoryPicker() is promise-based only, so a picked folder name cannot
   * be returned synchronously. The sync signature is kept because
   * PackProperties.selectSavePath() calls it synchronously; it returns
   * undefined on all platforms for now. Use addFolder() for the async
   * directory picking flow.
   */
  static selectFolder(): string | undefined {
    return undefined;
  }

  /**
   * Builds placeholder entries from persisted image metadata.
   * Binary image data is not persisted, so placeholders use a 1x1 white
   * pixel; the user must re-add the actual image files.
   */
  static loadImages(list: IImageMeta[], callback?: (images: WebImageMap) => void): void {
    const map: WebImageMap = {};
    const imgs: HTMLImageElement[] = [];
    const url = FileSystem.getPlaceholderUrl();

    for (const meta of list) {
      if (!meta || typeof meta.name !== "string") continue;

      const img = new Image() as WebImageElement;
      img.src = url;
      img._base64 = url;
      img.width = typeof meta.width === "number" && meta.width > 0 ? meta.width : 1;
      img.height = typeof meta.height === "number" && meta.height > 0 ? meta.height : 1;
      img.fsPath = { name: meta.name, path: "", folder: "" };

      map[meta.name] = img;
      imgs.push(img);
    }

    FileSystem.waitImagesLoaded(imgs, () => {
      if (callback) callback(map);
    });
  }

  /** 1x1 opaque white pixel used as placeholder src for persisted images. */
  private static getPlaceholderUrl(): string {
    if (FileSystem.placeholderUrl === null) {
      const canvas = document.createElement("canvas");
      canvas.width = 1;
      canvas.height = 1;

      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, 1, 1);
        FileSystem.placeholderUrl = canvas.toDataURL("image/png");
      } else {
        FileSystem.placeholderUrl = "";
      }
    }

    return FileSystem.placeholderUrl;
  }

  private static isImageName(name: string): boolean {
    const parts = name.split(".");
    const ext = parts.length > 1 ? parts[parts.length - 1].toLowerCase() : "";
    return IMAGES_EXT.indexOf(ext) >= 0;
  }

  private static readFileAsDataURL(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => reject(new Error(reader.error ? reader.error.message : "FileReader failed"));
      reader.readAsDataURL(file);
    });
  }

  /** Waits until every image finished loading, then calls callback. */
  private static waitImagesLoaded(images: HTMLImageElement[], callback: () => void): void {
    for (const img of images) {
      if (!img.complete) {
        setTimeout(() => FileSystem.waitImagesLoaded(images, callback), 50);
        return;
      }
    }

    callback();
  }

  /** Reads files as data URLs, builds Image objects, calls callback with the map. */
  private static filesToImages(items: IPendingImage[], callback: (images: WebImageMap) => void): void {
    const map: WebImageMap = {};
    const imgs: HTMLImageElement[] = [];
    let remaining = items.length;

    if (!remaining) {
      callback(map);
      return;
    }

    const onSettled = (): void => {
      remaining--;
      if (remaining === 0) {
        FileSystem.waitImagesLoaded(imgs, () => callback(map));
      }
    };

    for (const item of items) {
      FileSystem.readFileAsDataURL(item.file)
        .then((url) => {
          const img = new Image() as WebImageElement;
          img.src = url;
          img._base64 = url;
          img.fsPath = { name: item.name, path: "", folder: item.folder };

          map[item.name] = img;
          imgs.push(img);
          onSettled();
        })
        .catch(onSettled);
    }
  }

  /** Opens a file input dialog and calls onFiles with the picked files. */
  private static pickFiles(directory: boolean, onFiles: (files: File[]) => void): void {
    const input = document.createElement("input");
    input.type = "file";
    input.multiple = true;
    input.style.display = "none";

    if (directory) {
      input.setAttribute("webkitdirectory", "");
    } else {
      input.accept = "image/*";
    }

    document.body.appendChild(input);

    input.onchange = () => {
      const files = input.files ? Array.from(input.files) : [];
      input.remove();
      onFiles(files);
    };

    input.click();
  }

  /** Recursively collects image files from a picked directory handle. */
  private static async collectDirectoryItems(dir: IFileSystemDirectoryHandle, base: string, folder: string, out: IPendingImage[]): Promise<void> {
    for await (const handle of dir.values()) {
      if (handle.kind === "directory") {
        await FileSystem.collectDirectoryItems(handle, base + handle.name + "/", folder, out);
      } else if (FileSystem.isImageName(handle.name)) {
        const file = await handle.getFile();
        out.push({ name: base + handle.name, folder: folder, file: file });
      }
    }
  }
}

export default FileSystem;
