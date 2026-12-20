import { Observer, GLOBAL_EVENT } from './Observer.ts';
import PackProcessor from './PackProcessor.ts';
import type { IPackError } from './PackProcessor.ts';
import TextureRenderer from './utils/TextureRenderer.ts';
import { getFilterByType } from './filters/index.ts';
import I18 from './utils/I18.ts';
import { startExporter } from './exporters/index.ts';
import Tinifyer from './platform/web/Tinifyer.ts';
import Downloader from './platform/web/Downloader.ts';
import type { IExportFile, IImageMap, IPackOptions, IPackedRect, IPackResult } from './types.ts';

/** A single packed sheet together with its rendered canvas. */
interface IPackedSheet {
    data: IPackedRect[];
    buffer: HTMLCanvasElement;
    renderer: TextureRenderer;
}

let INSTANCE: APP | null = null;

class APP {

    images: IImageMap;
    packOptions: IPackOptions;
    packResult: IPackedSheet[] | null;

    constructor() {
        INSTANCE = this;

        this.images = {};
        this.packOptions = {};
        this.packResult = null;

        this.onPackComplete = this.onPackComplete.bind(this);
        this.onPackError = this.onPackError.bind(this);

        Observer.on(GLOBAL_EVENT.IMAGES_LIST_CHANGED, this.onImagesListChanged, this);
        Observer.on(GLOBAL_EVENT.PACK_OPTIONS_CHANGED, this.onPackOptionsChanged, this);
        Observer.on(GLOBAL_EVENT.PACK_EXPORTER_CHANGED, this.onPackExporterOptionsChanged, this);
        Observer.on(GLOBAL_EVENT.START_EXPORT, this.startExport, this);
    }

    static get i(): APP | null {
        return INSTANCE;
    }

    onImagesListChanged(data: IImageMap): void {
        this.images = data;
        this.pack();
    }

    onPackOptionsChanged(data: IPackOptions): void {
        this.packOptions = data;
        this.pack();
    }

    onPackExporterOptionsChanged(data: IPackOptions): void {
        this.packOptions = data;
    }

    pack(): void {
        const keys = Object.keys(this.images);

        if (keys.length > 0) {
            Observer.emit(GLOBAL_EVENT.SHOW_SHADER);
            setTimeout(() => this.doPack(), 0);
        }
        else {
            this.doPack();
        }
    }

    doPack(): void {
        PackProcessor.pack(this.images, this.packOptions, this.onPackComplete, this.onPackError);
    }

    onPackComplete(res: IPackResult): void {
        this.packResult = [];

        for (const data of res) {
            const renderer = new TextureRenderer(data, this.packOptions);

            this.packResult.push({
                data: data,
                buffer: renderer.buffer,
                renderer: renderer
            });
        }

        Observer.emit(GLOBAL_EVENT.PACK_COMPLETE, this.packResult);
        Observer.emit(GLOBAL_EVENT.HIDE_SHADER);
    }

    onPackError(err: IPackError): void {
        Observer.emit(GLOBAL_EVENT.HIDE_SHADER);
        Observer.emit(GLOBAL_EVENT.SHOW_MESSAGE, err.description);
    }

    startExport(): void {
        if (!this.packResult || !this.packResult.length) {
            Observer.emit(GLOBAL_EVENT.SHOW_MESSAGE, I18.f("NO_IMAGES_ERROR"));
            return;
        }

        Observer.emit(GLOBAL_EVENT.SHOW_SHADER);
        setTimeout(() => this.doExport(), 0);
    }

    async doExport(): Promise<void> {
        const exporter = this.packOptions.exporter!;
        const textureName = this.packOptions.textureName as string;
        const filterClass = getFilterByType(this.packOptions.filter as string)!;
        const filter = new filterClass();

        const files: IExportFile[] = [];

        const packResult = this.packResult!;
        let ix = 0;
        for (const item of packResult) {

            const fName = textureName + (packResult.length > 1 ? "-" + ix : "");

            const buffer = item.renderer.scale(this.packOptions.scale as number);

            let imageData: string = filter.apply(buffer).toDataURL(this.packOptions.textureFormat === "png" ? "image/png" : "image/jpeg");
            const parts = imageData.split(",");
            parts.shift();
            imageData = parts.join(",");

            try {
                imageData = await Tinifyer.start(imageData, this.packOptions);
            }
            catch (e) {
                Observer.emit(GLOBAL_EVENT.HIDE_SHADER);
                Observer.emit(GLOBAL_EVENT.SHOW_MESSAGE, e);
                return;
            }

            files.push({
                name: `${fName}.${this.packOptions.textureFormat}`,
                content: imageData,
                base64: true
            });

            //TODO: move to options
            const pixelFormat = this.packOptions.textureFormat === "png" ? "RGBA8888" : "RGB888";

            const options = {
                imageName: `${fName}`,
                imageFile: `${fName}.${this.packOptions.textureFormat}`,
                imageData: imageData,
                format: pixelFormat,
                textureFormat: this.packOptions.textureFormat,
                imageWidth: buffer.width,
                imageHeight: buffer.height,
                removeFileExtension: this.packOptions.removeFileExtension,
                prependFolderName: this.packOptions.prependFolderName,
                base64Export: this.packOptions.base64Export,
                scale: this.packOptions.scale,
                trimMode: this.packOptions.trimMode
            };

            try {
                files.push({
                    name: fName + "." + this.packOptions.exporter!.fileExt,
                    content: await startExporter(exporter, item.data, options)
                });
            }
            catch (e) {
                Observer.emit(GLOBAL_EVENT.HIDE_SHADER);
                Observer.emit(GLOBAL_EVENT.SHOW_MESSAGE, I18.f("EXPORTER_ERROR", e));
                return;
            }

            ix++;
        }

        Downloader.run(files, this.packOptions.fileName as string, this.packOptions.savePath);
        Observer.emit(GLOBAL_EVENT.HIDE_SHADER);
    }
}

export default APP;
