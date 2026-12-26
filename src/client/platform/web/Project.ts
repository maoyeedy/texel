import APP from "../../APP.ts";
import Storage from "../../utils/Storage.ts";
import { Observer, GLOBAL_EVENT } from "../../Observer.ts";
import FileSystem, { getFileSystemAccessWindow } from "./FileSystem.ts";
import type { IFileSystemFileHandle, IImageMeta, WebImageElement } from "./FileSystem.ts";
import { getPackerByType } from "../../packers/index.ts";
import { getExporterByType } from "../../exporters/index.ts";
import { clearUndo } from "../../ui/undoStack.ts";
import appInfo from "../../../../package.json";

// Storage prefixes keys with "t-packer-", so this is stored as
// "t-packer-current-project".
const STORAGE_CURRENT_PROJECT_KEY = "current-project";

// Raw localStorage key, same as the original Electron app.
const RECENT_PROJECTS_KEY = "recent-projects";
const MAX_RECENT_PROJECTS = 10;

/** Persisted project file (.ftpp) content. Image binary data is not persisted. */
export interface IProjectData {
  meta: { version: string };
  savePath: string;
  images: IImageMeta[];
  folders: string[];
  packOptions: Record<string, unknown>;
}

let currentProjectHandle: IFileSystemFileHandle | null = null;
let currentProjectPath = "";
let currentProjectModified = false;

class Project {
  /** Starts project tracking and restores the last localStorage session. */
  static init(): void {
    Project.startObserv();

    const data: unknown = Storage.load(STORAGE_CURRENT_PROJECT_KEY);
    if (Project.isProjectData(data)) {
      Project.applyData(data, "", null);
    }
  }

  static startObserv(): void {
    Project.stopObserv();

    Observer.on(GLOBAL_EVENT.IMAGES_LIST_CHANGED, Project.onProjectChanged);
    Observer.on(GLOBAL_EVENT.PACK_OPTIONS_CHANGED, Project.onProjectChanged);
    Observer.on(GLOBAL_EVENT.PACK_EXPORTER_CHANGED, Project.onProjectChanged);
  }

  static stopObserv(): void {
    Observer.off(GLOBAL_EVENT.IMAGES_LIST_CHANGED, Project.onProjectChanged);
    Observer.off(GLOBAL_EVENT.PACK_OPTIONS_CHANGED, Project.onProjectChanged);
    Observer.off(GLOBAL_EVENT.PACK_EXPORTER_CHANGED, Project.onProjectChanged);
  }

  static onProjectChanged(this: void): void {
    Project.setProjectChanged(true);
  }

  static setProjectChanged(val: boolean): void {
    currentProjectModified = !!val;
  }

  static isModified(): boolean {
    return currentProjectModified;
  }

  static getData(): IProjectData {
    const app = APP.i;
    const images: IImageMeta[] = [];
    const folders: string[] = [];
    const packOptions: Record<string, unknown> = {};
    let savePath = "";

    if (app) {
      for (const key of Object.keys(app.images)) {
        const image: WebImageElement = app.images[key];
        const fsPath = image.fsPath;

        if (fsPath && fsPath.folder) {
          if (folders.indexOf(fsPath.folder) < 0) folders.push(fsPath.folder);
        } else {
          images.push({ name: key, width: image.width, height: image.height });
        }
      }

      Object.assign(packOptions, app.packOptions);

      // Store packer/exporter as type names, not class instances.
      const packer = app.packOptions.packer as { type?: string } | string | undefined;
      if (typeof packer === "string") {
        packOptions.packer = packer;
      } else if (packer && typeof packer.type === "string") {
        packOptions.packer = packer.type;
      } else {
        packOptions.packer = undefined;
      }

      packOptions.exporter = app.packOptions.exporter ? app.packOptions.exporter.type : undefined;

      if (typeof app.packOptions.savePath === "string") {
        savePath = app.packOptions.savePath;
      }
    }

    return {
      meta: { version: appInfo.version },
      savePath: savePath,
      images: images,
      folders: folders,
      packOptions: packOptions,
    };
  }

  static getRecentProjects(): string[] {
    if (typeof localStorage === "undefined") return [];

    const raw = localStorage.getItem(RECENT_PROJECTS_KEY);
    if (!raw) return [];

    try {
      const parsed: unknown = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter((item): item is string => typeof item === "string");
      }
    } catch (e) {
      // Corrupted value, fall through to an empty list.
    }

    return [];
  }

  static updateRecentProjects(path: string): void {
    const recentProjects = Project.getRecentProjects().filter((item) => item !== path);

    if (path) recentProjects.unshift(path);

    const result = recentProjects.slice(0, MAX_RECENT_PROJECTS);

    if (typeof localStorage !== "undefined") {
      localStorage.setItem(RECENT_PROJECTS_KEY, JSON.stringify(result));
    }
  }

  /** Saves to the current project file, or asks for one via saveAs(). */
  static async save(): Promise<void> {
    const data = Project.getData();

    // Always mirror to localStorage so a page reload can restore the session.
    Storage.save(STORAGE_CURRENT_PROJECT_KEY, data);

    if (!currentProjectHandle) {
      await Project.saveAs();
      return;
    }

    if (await Project.writeProjectFile(currentProjectHandle, data)) {
      Project.setProjectChanged(false);
      Project.updateRecentProjects(currentProjectPath);
    }
  }

  /** Saves to a new .ftpp file picked via the File System Access API. */
  static async saveAs(): Promise<void> {
    const data = Project.getData();
    Storage.save(STORAGE_CURRENT_PROJECT_KEY, data);

    const w = getFileSystemAccessWindow();

    if (!w || typeof w.showSaveFilePicker !== "function") {
      // File System Access API unavailable: localStorage-only fallback.
      Project.setProjectChanged(false);
      return;
    }

    try {
      const handle = await w.showSaveFilePicker({
        types: [{ mimeType: "application/json", extensions: [".ftpp"] }],
        suggestedName: "project.ftpp",
      });

      if (await Project.writeProjectFile(handle, data)) {
        currentProjectHandle = handle;
        currentProjectPath = handle.name;
        Project.setProjectChanged(false);
        Project.updateRecentProjects(handle.name);
      }
    } catch (e) {
      // User cancelled the save dialog.
    }
  }

  /** Loads a .ftpp file picked via the File System Access API, or the localStorage mirror. */
  static async load(): Promise<void> {
    const w = getFileSystemAccessWindow();

    if (w && typeof w.showOpenFilePicker === "function") {
      try {
        const handles = await w.showOpenFilePicker({
          types: [{ mimeType: "application/json", extensions: [".ftpp"] }],
          multiple: false,
        });

        const handle = handles[0];
        if (!handle) return;

        const file = await handle.getFile();
        const text = await file.text();

        let data: unknown = null;
        try {
          data = JSON.parse(text);
        } catch (e) {
          return; // Not a valid JSON project file.
        }

        if (Project.isProjectData(data)) {
          Project.applyData(data, handle.name, handle);
        }
      } catch (e) {
        // User cancelled the open dialog.
      }
      return;
    }

    // Fallback: load the project mirrored in localStorage.
    const data: unknown = Storage.load(STORAGE_CURRENT_PROJECT_KEY);
    if (Project.isProjectData(data)) {
      Project.applyData(data, "", null);
    }
  }

  /** Resets to a fresh, empty project. */
  static create(): void {
    Project.stopObserv();
    clearUndo();

    currentProjectHandle = null;
    currentProjectPath = "";

    // Clear the localStorage mirror (Storage serializes null as "null").
    Storage.save(STORAGE_CURRENT_PROJECT_KEY, null);

    Observer.emit(GLOBAL_EVENT.IMAGES_LIST_CHANGED, {});

    Project.setProjectChanged(false);
    Project.startObserv();
  }

  private static isProjectData(data: unknown): data is IProjectData {
    if (!data || typeof data !== "object") return false;

    const packOptions = (data as Record<string, unknown>).packOptions;
    return typeof packOptions === "object" && packOptions !== null && !Array.isArray(packOptions);
  }

  private static applyData(data: IProjectData, path: string, handle: IFileSystemFileHandle | null): void {
    Project.stopObserv();
    clearUndo();

    currentProjectHandle = handle;
    currentProjectPath = path;

    // Restore pack options, resolving packer/exporter type names back to
    // their definitions, then notify listeners so the UI updates.
    const packOptions: Record<string, unknown> = Object.assign({}, data.packOptions);

    if (typeof packOptions.packer === "string") {
      packOptions.packer = getPackerByType(packOptions.packer) || undefined;
    }

    if (typeof packOptions.exporter === "string") {
      packOptions.exporter = getExporterByType(packOptions.exporter) || undefined;
    }

    Observer.emit(GLOBAL_EVENT.PACK_OPTIONS_CHANGED, packOptions);

    // Binary image data is not persisted: restore placeholder entries and
    // let the user re-add the actual image files.
    FileSystem.loadImages(data.images || [], (images) => {
      Observer.emit(GLOBAL_EVENT.IMAGES_LIST_CHANGED, images);
      Project.startObserv();
    });

    Project.setProjectChanged(false);

    if (path) {
      Project.updateRecentProjects(path);
    }
  }

  private static async writeProjectFile(handle: IFileSystemFileHandle, data: IProjectData): Promise<boolean> {
    try {
      const writable = await handle.createWritable();
      await writable.write(JSON.stringify(data, null, 2));
      await writable.close();
      return true;
    } catch (e) {
      return false;
    }
  }
}

export default Project;
