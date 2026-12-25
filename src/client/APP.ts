import { Observer, GLOBAL_EVENT, PACK_ERROR } from "./Observer.ts";
import PackProcessor from "./PackProcessor.ts";
import type { IPackError } from "./PackProcessor.ts";
import TextureRenderer from "./utils/TextureRenderer.ts";
import { getFilterByType } from "./filters/index.ts";
import { startExporter } from "./exporters/index.ts";
import Tinifyer from "./platform/web/Tinifyer.ts";
import Downloader from "./platform/web/Downloader.ts";
import type { IExportFile, IImageMap, IPackOptions, IPackedRect, IPackResult } from "./types.ts";

/** A single packed sheet together with its rendered canvas. */
interface IPackedSheet {
  data: IPackedRect[];
  buffer: HTMLCanvasElement;
  renderer: TextureRenderer;
}

/** Debounce delay in ms for pack operations triggered by option changes. */
const PACK_DEBOUNCE_MS = 150;

class APP {
  static i: APP | null = null;

  images: IImageMap;
  packOptions: IPackOptions;
  packResult: IPackedSheet[] | null;
  private packTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    APP.i = this;

    this.images = {};
    this.packOptions = {};
    this.packResult = null;

    this.onPackComplete = this.onPackComplete.bind(this);
    this.onPackError = this.onPackError.bind(this);

    Observer.on(GLOBAL_EVENT.IMAGES_LIST_CHANGED, (data: IImageMap) => this.onImagesListChanged(data));
    Observer.on(GLOBAL_EVENT.PACK_OPTIONS_CHANGED, (data: IPackOptions) => this.onPackOptionsChanged(data));
    Observer.on(GLOBAL_EVENT.PACK_EXPORTER_CHANGED, (data: IPackOptions) => this.onPackExporterOptionsChanged(data));
    Observer.on(GLOBAL_EVENT.START_EXPORT, () => this.startExport());
  }

  onImagesListChanged(data: IImageMap): void {
    this.images = data;
    this.pack(true);
  }

  onPackOptionsChanged(data: IPackOptions): void {
    this.packOptions = data;
    this.pack();
  }

  onPackExporterOptionsChanged(data: IPackOptions): void {
    this.packOptions = data;
  }

  /**
   * Schedules a pack operation. Option changes are debounced to avoid
   * re-packing on every slider tick; image list changes pack immediately.
   * @param immediate - Skip debouncing and pack on the next tick.
   */
  pack(immediate: boolean = false): void {
    if (this.packTimer !== null) {
      clearTimeout(this.packTimer);
      this.packTimer = null;
    }

    const keys = Object.keys(this.images);

    if (keys.length === 0) {
      this.doPack();
      return;
    }

    const delay = immediate ? 0 : PACK_DEBOUNCE_MS;
    this.packTimer = setTimeout(() => {
      this.packTimer = null;
      Observer.emit(GLOBAL_EVENT.SHOW_SHADER);
      this.doPack();
    }, delay);
  }

  doPack(): void {
    // The shader covers the app while packing, so any failure must end in onPackError.
    try {
      PackProcessor.pack(
        this.images,
        this.packOptions,
        (res) => this.onPackComplete(res),
        (err) => this.onPackError(err),
      );
    } catch (e) {
      this.onPackError({ description: `Packing error: ${e instanceof Error ? e.message : String(e)}` });
    }
  }

  onPackComplete(res: IPackResult): void {
    this.packResult = [];

    for (const data of res) {
      const renderer = new TextureRenderer(data, this.packOptions);

      this.packResult.push({
        data: data,
        buffer: renderer.buffer,
        renderer: renderer,
      });
    }

    Observer.emit(GLOBAL_EVENT.PACK_COMPLETE, this.packResult);
    Observer.emit(GLOBAL_EVENT.HIDE_SHADER);
  }

  onPackError(err: IPackError): void {
    // The sheet of an earlier pack no longer matches the settings, so it cannot be exported.
    this.packResult = null;
    Observer.emit(GLOBAL_EVENT.HIDE_SHADER);
    Observer.emit(GLOBAL_EVENT.SHOW_MESSAGE, err.description, null, PACK_ERROR);
  }

  startExport(): void {
    // A pack still waiting for its debounce has to run first, or the old sheet goes out.
    if (this.packTimer !== null) {
      clearTimeout(this.packTimer);
      this.packTimer = null;
      this.doPack();
      // It failed and has said why.
      if (!this.packResult) return;
    }

    if (!this.packResult || !this.packResult.length) {
      Observer.emit(GLOBAL_EVENT.SHOW_MESSAGE, "Please, add images first");
      return;
    }

    Observer.emit(GLOBAL_EVENT.SHOW_SHADER);
    setTimeout(() => {
      void this.doExport();
    }, 0);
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
      // Strip the data-URL prefix up to the first comma. Equivalent to
      // split(",")/shift()/join(",") (empty string when no comma is present)
      // without the intermediate array and full-string copies.
      const commaIx = imageData.indexOf(",");
      imageData = commaIx < 0 ? "" : imageData.slice(commaIx + 1);

      try {
        imageData = await Tinifyer.start(imageData, this.packOptions);
      } catch (e) {
        Observer.emit(GLOBAL_EVENT.HIDE_SHADER);
        Observer.emit(GLOBAL_EVENT.SHOW_MESSAGE, e);
        return;
      }

      files.push({
        name: `${fName}.${this.packOptions.textureFormat}`,
        content: imageData,
        base64: true,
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
        trimMode: this.packOptions.trimMode,
      };

      try {
        files.push({
          name: fName + "." + this.packOptions.exporter!.fileExt,
          content: await startExporter(exporter, item.data, options),
        });
      } catch (e) {
        Observer.emit(GLOBAL_EVENT.HIDE_SHADER);
        Observer.emit(GLOBAL_EVENT.SHOW_MESSAGE, `Export error: ${e instanceof Error ? e.message : String(e)}`);
        return;
      }

      ix++;
    }

    Downloader.run(files, this.packOptions.fileName as string, this.packOptions.savePath);
    Observer.emit(GLOBAL_EVENT.HIDE_SHADER);
  }
}

export default APP;
