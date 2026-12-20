import type { IImageEntry } from '../types.ts';

type Base64ImageSource = Pick<IImageEntry, 'name' | 'url' | 'fsPath'>;

type LoadedImage = HTMLImageElement & {
    _base64?: string;
    fsPath?: IImageEntry['fsPath'];
};

type ProgressCallback = (progress: number) => void;
type EndCallback = (loaded: Record<string, LoadedImage>) => void;

class Base64ImagesLoader {

    data!: Base64ImageSource[];
    loaded: Record<string, LoadedImage>;
    onProgress: ProgressCallback | null;
    onEnd: EndCallback | null;

    constructor() {
        this.loaded = {};

        this.onProgress = null;
        this.onEnd = null;

        this.waitImages = this.waitImages.bind(this);
    }

    load(data: Base64ImageSource[], onProgress: ProgressCallback | null = null, onEnd: EndCallback | null = null): void {
        this.data = data.slice();

        this.onProgress = onProgress;
        this.onEnd = onEnd;

        for (const item of data) {
            const img: LoadedImage = new Image();
            img.src = item.url;
            img._base64 = item.url;
            img.fsPath = item.fsPath;

            this.loaded[item.name] = img;
        }

        this.waitImages();
    }

    waitImages(): void {
        let ready = true;
        let loaded = 0;
        const keys = Object.keys(this.loaded);

        for (const key of keys) {
            if (!this.loaded[key].complete) {
                ready = false;
            }
            else {
                loaded++;
            }
        }

        if (ready) {
            if (this.onEnd) this.onEnd(this.loaded);
        }
        else {
            if (this.onProgress) this.onProgress(loaded / keys.length);
            setTimeout(this.waitImages, 50);
        }
    }
}

export default Base64ImagesLoader;
