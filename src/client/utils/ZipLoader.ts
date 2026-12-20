import JSZip from 'jszip';

import { Observer, GLOBAL_EVENT } from '../Observer.ts';
import I18 from './I18.ts';
import type { IImageMap } from '../types.ts';

type ZipInput = Parameters<JSZip['loadAsync']>[0];
type ProgressCallback = (progress: number) => void;
type EndCallback = (loaded: IImageMap) => void;

class ZipLoader {

    onProgress: ProgressCallback | null;
    onEnd: EndCallback | null;
    zip: JSZip | null;
    filesList: string[];
    loaded: IImageMap;
    loadedCnt: number;

    constructor() {
        this.onProgress = null;
        this.onEnd = null;
        this.zip = null;
        this.filesList = [];
        this.loaded = {};
        this.loadedCnt = 0;

        this.waitImages = this.waitImages.bind(this);
    }

    load(file: ZipInput, onProgress: ProgressCallback | null = null, onEnd: EndCallback | null = null): void {

        this.onProgress = onProgress;
        this.onEnd = onEnd;

        this.zip = new JSZip();
        this.zip.loadAsync(file).then(
            () => {
                this.parseZip();
            },
            () => {
                Observer.emit(GLOBAL_EVENT.SHOW_MESSAGE, I18.f("INVALID_ZIP_ERROR"));
                if (this.onEnd) this.onEnd({});
            }
        );
    }

    parseZip(): void {

        const extensions = ["png", "jpg", "jpeg", "gif"];
        this.filesList = [];

        const zip = this.zip!;
        const files = Object.keys(zip.files);

        for (const name of files) {
            const file = zip.files[name];

            if (!file.dir) {
                const ext = name.split(".").pop()!.toLowerCase();
                if (extensions.indexOf(ext) >= 0 && name.toUpperCase().indexOf("__MACOSX") < 0) {
                    this.filesList.push(name);
                }
            }
        }

        this.loadedCnt = 0;

        this.loadNext();
    }

    loadNext(): void {
        if (!this.filesList.length) {
            this.waitImages();
            return;
        }

        const name = this.filesList.shift()!;

        this.zip!.file(name)!.async("base64").
            then(d => {
                const ext = name.split(".").pop()!.toLowerCase();
                const content = "data:image/" + ext + ";base64," + d;

                const img: IImageMap[string] = new Image();

                img.src = content;
                img._base64 = content;

                this.loaded[name] = img;
                this.loadedCnt++;

                if (this.onProgress) {
                    this.onProgress(this.loadedCnt / (this.loadedCnt + this.filesList.length));
                }

                this.loadNext();
            });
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
            if (this.onEnd) this.onEnd(this.loaded);
        }
        else {
            setTimeout(this.waitImages, 50);
        }
    }
}

export default ZipLoader;
