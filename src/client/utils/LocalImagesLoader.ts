import { addKeepingBoth } from "./mergeImages.ts";
import { reportBrokenImages, showBrokenImages } from "./reportBrokenImages.ts";

/** `relativePath` names a sprite from a dropped or picked folder. */
type LocalFile = File & { path?: string; relativePath?: string };

type LoadedImage = HTMLImageElement & {
  _base64?: string;
  fsPath?: { name: string; path: string; folder: string };
};

type ProgressCallback = (progress: number) => void;
type EndCallback = (loaded: Record<string, LoadedImage>) => void;

class LocalImagesLoader {
  data: LocalFile[] | null;
  loaded: Record<string, LoadedImage>;
  loadedCnt: number;
  unreadable: string[];
  /** Is given the names of the skipped files. */
  report: (names: string[]) => void;
  onProgress: ProgressCallback | null;
  onEnd: EndCallback | null;

  constructor() {
    this.data = null;
    this.loaded = {};
    this.loadedCnt = 0;
    this.unreadable = [];
    this.report = showBrokenImages;

    this.onProgress = null;
    this.onEnd = null;

    this.waitImages = this.waitImages.bind(this);
  }

  load(data: ArrayLike<LocalFile>, onProgress: ProgressCallback | null = null, onEnd: EndCallback | null = null): void {
    this.data = [];

    for (let i = 0; i < data.length; i++) {
      this.data.push(data[i]);
    }

    this.onProgress = onProgress;
    this.onEnd = onEnd;

    this.loadNext();
  }

  loadNext(): void {
    if (!this.data!.length) {
      this.waitImages();
      return;
    }

    const types = ["image/png", "image/jpg", "image/jpeg", "image/gif"];
    const item = this.data!.shift()!;

    if (types.indexOf(item.type) >= 0) {
      const img: LoadedImage = new Image();

      let path: string;
      let name: string;

      if (item.path) {
        path = item.path.split("\\").join("/");
        name = path.split("/").pop()!;
      } else {
        path = item.name;
        name = item.name;
      }

      img.fsPath = {
        name: name,
        path: path,
        folder: "",
      };

      const reader = new FileReader();
      reader.onload = (e) => {
        const target = e.target as FileReader;
        img.src = target.result as string;
        img._base64 = target.result as string;

        addKeepingBoth(this.loaded, item.relativePath || item.name, img);
        this.loadedCnt++;

        if (this.onProgress) {
          this.onProgress(this.loadedCnt / (this.loadedCnt + this.data!.length));
        }

        this.loadNext();
      };

      reader.onerror = () => {
        this.unreadable.push(item.name);
        this.loadNext();
      };

      reader.readAsDataURL(item);
    } else {
      this.loadNext();
    }
  }

  waitImages(): void {
    let ready = true;

    for (const key of Object.keys(this.loaded)) {
      if (!this.loaded[key].complete) {
        ready = false;
        break;
      }
    }

    if (ready) {
      reportBrokenImages(this.loaded, this.unreadable, this.report);
      if (this.onEnd) this.onEnd(this.loaded);
    } else {
      setTimeout(() => this.waitImages(), 50);
    }
  }
}

export default LocalImagesLoader;
