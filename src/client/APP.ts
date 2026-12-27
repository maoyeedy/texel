import { Observer, GLOBAL_EVENT } from "./Observer.ts";
import PackProcessor from "./PackProcessor.ts";
import type { IPackError } from "./PackProcessor.ts";
import TextureRenderer from "./utils/TextureRenderer.ts";
import { getFilterByType } from "./filters/index.ts";
import { exportData } from "./exporters/index.ts";
import { exportFileNames } from "./exporters/fileNames.ts";
import { UNITY, nameClash, readOldSheet, type IOldSheet } from "./exporters/unity.ts";
import { failedText, planFiles, questionText, SAVED_TITLE, savedText, type IPlannedFile, type ISheetFiles } from "./exporters/folderPlan.ts";
import { sizeFix, type ISizeFix } from "./maxSize.ts";
import Tinifyer from "./platform/web/Tinifyer.ts";
import Downloader from "./platform/web/Downloader.ts";
import Folder from "./platform/web/Folder.ts";
import type { IFileSystemDirectoryHandle } from "./platform/web/FileSystem.ts";
import type { IMessageBoxButton } from "./ui/types.ts";
import type { IExportFile, IImageMap, IPackOptions, IPackedRect, IPackResult } from "./types.ts";

/** A single packed sheet together with its rendered canvas. */
interface IPackedSheet {
  data: IPackedRect[];
  buffer: HTMLCanvasElement;
  renderer: TextureRenderer;
}

/** Every file of an export, and the same by sheet. */
interface IMadeFiles {
  files: IExportFile[];
  sheets: ISheetFiles[];
}

/** Why the latest pack failed. The sheet of an earlier pack stays on screen but is not exported. */
export interface IPackFailure {
  description: string;
  /**
   * Set when sprites are larger than Max Size. A fix is offered only if its pack succeeds: sheets is
   * the count with the suggested sizes (0: they don't pack), powerOfTwoOff that turning it off does.
   */
  size: (ISizeFix & { files: string[]; sheets: number; powerOfTwoOff: boolean }) | null;
}

const TOO_LARGE = "This sheet is too large for the browser. Lower Max Size.";

/** Debounce delay in ms for pack operations triggered by option changes. */
const PACK_DEBOUNCE_MS = 150;

class APP {
  static i: APP | null = null;

  images: IImageMap;
  packOptions: IPackOptions;
  packResult: IPackedSheet[] | null;
  packError: IPackError | null;
  private packTimer: ReturnType<typeof setTimeout> | null = null;
  private saving = false;

  constructor() {
    APP.i = this;

    this.images = {};
    this.packOptions = {};
    this.packResult = null;
    this.packError = null;

    this.onPackComplete = this.onPackComplete.bind(this);
    this.onPackError = this.onPackError.bind(this);

    Observer.on(GLOBAL_EVENT.IMAGES_LIST_CHANGED, (data: IImageMap) => this.onImagesListChanged(data));
    Observer.on(GLOBAL_EVENT.PACK_OPTIONS_CHANGED, (data: IPackOptions) => this.onPackOptionsChanged(data));
    Observer.on(GLOBAL_EVENT.PACK_EXPORTER_CHANGED, (data: IPackOptions) => this.onPackExporterOptionsChanged(data));
    Observer.on(GLOBAL_EVENT.START_EXPORT, () => this.startExport());
    Observer.on(GLOBAL_EVENT.START_SAVE, () => void this.startSave());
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
    this.packError = null;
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
    this.packError = err;
    const failure: IPackFailure = { description: err.description, size: this.sizeFailure(err) };
    Observer.emit(GLOBAL_EVENT.HIDE_SHADER);
    Observer.emit(GLOBAL_EVENT.PACK_FAILED, failure);
  }

  private sizeFailure(err: IPackError): IPackFailure["size"] {
    const fix = sizeFix(err.blocked ?? [], this.packOptions);
    if (!fix) return null;

    // Packs without drawing: only the packer knows whether a fix works and how many sheets it takes.
    const sheetsWith = (changes: IPackOptions): number => {
      let sheets = 0;
      PackProcessor.pack(this.images, { ...this.packOptions, ...changes }, (res) => (sheets = res.length));
      return sheets;
    };

    return {
      ...fix,
      files: err.blocked!.map((sprite) => sprite.file),
      sheets: sheetsWith({ width: fix.useWidth, height: fix.useHeight }),
      powerOfTwoOff: !!this.packOptions.powerOfTwo && sheetsWith({ powerOfTwo: false }) > 0,
    };
  }

  /** Whether there is a sheet to export; if not, the page says why. */
  private hasSheet(): boolean {
    // A pack still waiting for its debounce has to run first, or the old sheet goes out.
    if (this.packTimer !== null) {
      clearTimeout(this.packTimer);
      this.packTimer = null;
      this.doPack();
    }

    // The sheet of an earlier pack no longer matches the settings; the preview says why.
    if (this.packError) return false;

    if (!this.packResult || !this.packResult.length) {
      Observer.emit(GLOBAL_EVENT.SHOW_MESSAGE, "Please, add images first");
      return false;
    }
    return true;
  }

  startExport(): void {
    if (!this.hasSheet()) return;

    Observer.emit(GLOBAL_EVENT.SHOW_SHADER);
    setTimeout(() => {
      void this.doExport();
    }, 0);
  }

  async doExport(): Promise<void> {
    const made = await this.makeFiles();
    if (!made) return;

    Downloader.run(made.files, this.packOptions.fileName as string);
    Observer.emit(GLOBAL_EVENT.HIDE_SHADER);
  }

  async startSave(): Promise<void> {
    if (this.saving) return;
    this.saving = true;
    try {
      // First of all: the browser opens the dialog only right after the click.
      const dir = await Folder.pick();
      if (!dir || !this.hasSheet()) return;

      Observer.emit(GLOBAL_EVENT.SHOW_SHADER);
      await new Promise((resolve) => setTimeout(resolve, 0));
      await this.doSave(dir);
    } catch (e) {
      Observer.emit(GLOBAL_EVENT.HIDE_SHADER);
      Observer.emit(GLOBAL_EVENT.SHOW_MESSAGE, `Nothing was saved. ${e instanceof Error ? e.message : String(e)}\nChoose another folder, or use Export ZIP.`);
    } finally {
      this.saving = false;
    }
  }

  /** Makes every file and reads what is in the folder; asks before it replaces what is no earlier sheet. */
  async doSave(dir: IFileSystemDirectoryHandle): Promise<void> {
    const unity = this.packOptions.exporter!.type === UNITY;
    const made = await this.makeFiles(async (image) => {
      const meta = unity ? await Folder.read(dir, `${image}.meta`) : undefined;
      return meta && readOldSheet(image, meta, await Folder.read(dir, image));
    });
    if (!made) return;

    const found = new Set<string>();
    for (const { name } of made.files) if (await Folder.find(dir, name)) found.add(name);
    const plan = planFiles(made.sheets, found, unity);

    const ask = plan.filter((file) => file.action === "ask").map((file) => file.name);
    if (!ask.length) {
      await this.writeFolder(dir, made, plan, unity);
      return;
    }
    const replace = (): void => {
      Observer.emit(GLOBAL_EVENT.SHOW_SHADER);
      void this.writeFolder(dir, made, plan, unity);
    };
    const caption = `Replace ${ask.length} ${ask.length === 1 ? "File" : "Files"}`;
    Observer.emit(GLOBAL_EVENT.HIDE_SHADER);
    Observer.emit(GLOBAL_EVENT.SHOW_MESSAGE, questionText(dir.name, ask), { replace: { caption, callback: replace } }, "Replace Files");
  }

  private async writeFolder(dir: IFileSystemDirectoryHandle, made: IMadeFiles, plan: IPlannedFile[], unity: boolean): Promise<void> {
    this.saving = true;
    const files = made.files.map((file, ix) => ({ ...file, isNew: plan[ix].action === "new" }));
    // Data files before their pictures: if a picture fails, the next save still reads the old one's size, which decides about Unity's max size.
    const { written, failed } = await Folder.write(dir, files.toReversed());
    this.saving = false;
    Observer.emit(GLOBAL_EVENT.HIDE_SHADER);
    if (failed) Observer.emit(GLOBAL_EVENT.SHOW_MESSAGE, failedText(dir.name, plan, written, failed), null, written.length ? "Export Incomplete" : "Export Failed");
    else Observer.emit(GLOBAL_EVENT.SHOW_MESSAGE, savedText(dir.name, plan, made.sheets, unity), null, SAVED_TITLE);
  }

  /** Every file of the export. Null when one can't be made; the page has said why. `oldSheet` reads the sheet that is to be replaced. */
  private async makeFiles(oldSheet?: (image: string) => Promise<IOldSheet | undefined>): Promise<IMadeFiles | null> {
    const exporter = this.packOptions.exporter!;
    const textureName = this.packOptions.textureName as string;
    const filterClass = getFilterByType(this.packOptions.filter as string)!;
    const filter = new filterClass();

    const files: IExportFile[] = [];
    const sheets: ISheetFiles[] = [];

    const packResult = this.packResult!;

    // Before anything is rendered: two sprites of one name would share one id in Unity.
    const clash =
      exporter.type === UNITY
        ? nameClash(
            packResult.flatMap((item) => item.data),
            this.packOptions,
          )
        : null;
    if (clash) {
      // Either button renames every sprite, and with the names their ids.
      const breaks = "The button renames every sprite, so references made in Unity before will break.";
      const fix = (changes: IPackOptions) => () => void Observer.emit(GLOBAL_EVENT.SET_PACK_OPTIONS, changes);
      let advice = "Rename the files.";
      let buttons: Record<string, IMessageBoxButton> | null = null;
      if (clash.folders) {
        advice = `Add folder names, or rename the files. ${breaks}`;
        buttons = { addFolders: { caption: "Add Folder Names", callback: fix({ prependFolderName: true }) } };
      } else if (clash.extensions) {
        advice = `Turn Remove File Ext off, or rename the files. ${breaks}`;
        buttons = { keepExtensions: { caption: "Keep File Extensions", callback: fix({ removeFileExtension: false }) } };
      }
      Observer.emit(GLOBAL_EVENT.HIDE_SHADER);
      Observer.emit(GLOBAL_EVENT.SHOW_MESSAGE, `${clash.message} ${advice}`, buttons);
      return null;
    }

    const names = exportFileNames(textureName, this.packOptions.textureFormat as string, exporter.fileExt, packResult.length);
    for (const [ix, item] of packResult.entries()) {
      const imageFile = names.images[ix];
      const fName = imageFile.slice(0, imageFile.lastIndexOf("."));

      // A canvas too large for the browser throws, or gives the empty "data:,".
      let buffer: HTMLCanvasElement | undefined;
      let imageData = "data:,";
      try {
        buffer = item.renderer.scale(this.packOptions.scale as number);
        imageData = filter.apply(buffer).toDataURL(this.packOptions.textureFormat === "png" ? "image/png" : "image/jpeg");
      } catch {
        // Said below.
      }
      if (!buffer || imageData === "data:,") {
        Observer.emit(GLOBAL_EVENT.HIDE_SHADER);
        Observer.emit(GLOBAL_EVENT.SHOW_MESSAGE, TOO_LARGE);
        return null;
      }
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
        return null;
      }

      files.push({
        name: imageFile,
        content: imageData,
        base64: true,
      });

      //TODO: move to options
      const pixelFormat = this.packOptions.textureFormat === "png" ? "RGBA8888" : "RGB888";

      const options = {
        imageName: `${fName}`,
        imageFile: imageFile,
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
        pixelsPerUnit: this.packOptions.pixelsPerUnit,
        filterMode: this.packOptions.filterMode,
      };

      try {
        const { text, kept } = await exportData(exporter, item.data, options, await oldSheet?.(imageFile));
        files.push({ name: names.data[ix], content: text });
        sheets.push({ image: imageFile, data: names.data[ix], kept });
      } catch (e) {
        Observer.emit(GLOBAL_EVENT.HIDE_SHADER);
        Observer.emit(GLOBAL_EVENT.SHOW_MESSAGE, `Export error: ${e instanceof Error ? e.message : String(e)}`);
        return null;
      }
    }

    return { files, sheets };
  }
}

export default APP;
