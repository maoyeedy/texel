import React from "react";

import LocalImagesLoader from "../utils/LocalImagesLoader.ts";
import ZipLoader from "../utils/ZipLoader.ts";
import I18 from "../utils/I18.ts";

import { Observer, GLOBAL_EVENT } from "../Observer.ts";
import ImagesTree from "./ImagesTree.tsx";
import type { IImagesTreeItem } from "./ImagesTree.tsx";

import { smartSortImages } from "../utils/common.ts";

// Defined at build time (scripts/build.ts defines PLATFORM as "web").
declare const PLATFORM: string;

/** A loaded image entry with the selection state flags managed by the list. */
interface IImageItem extends HTMLImageElement {
  _base64?: string;
  fsPath?: { name: string; path: string; folder: string };
  selected?: boolean;
  current?: boolean;
}

type IImagesMap = Record<string, IImageItem>;

interface IImagesListState {
  images: IImagesMap;
}

/** Payload of the IMAGE_ITEM_SELECTED event. */
interface IImageItemSelectedEvent {
  isFolder: boolean;
  path: string;
  ctrlKey: boolean;
  shiftKey: boolean;
}

let INSTANCE: ImagesList | null = null;

class ImagesList extends React.Component<{}, IImagesListState> {
  private imagesTreeRef = React.createRef<HTMLDivElement>();
  private dropHelpRef = React.createRef<HTMLDivElement>();
  private addImagesInputRef = React.createRef<HTMLInputElement>();
  private addZipInputRef = React.createRef<HTMLInputElement>();

  constructor(props: {}) {
    super(props);

    INSTANCE = this;

    this.addImages = this.addImages.bind(this);
    this.addZip = this.addZip.bind(this);
    this.loadImagesComplete = this.loadImagesComplete.bind(this);
    this.clear = this.clear.bind(this);
    this.deleteSelectedImages = this.deleteSelectedImages.bind(this);
    this.doClear = this.doClear.bind(this);
    this.onFilesDrop = this.onFilesDrop.bind(this);
    this.handleImageItemSelected = this.handleImageItemSelected.bind(this);
    this.handleImageClearSelection = this.handleImageClearSelection.bind(this);

    Observer.on(GLOBAL_EVENT.IMAGE_ITEM_SELECTED, this.handleImageItemSelected, this);
    Observer.on(GLOBAL_EVENT.IMAGE_CLEAR_SELECTION, this.handleImageClearSelection, this);

    this.handleKeys = this.handleKeys.bind(this);

    window.addEventListener("keydown", this.handleKeys, false);

    this.state = { images: {} };
  }

  static get i(): ImagesList | null {
    return INSTANCE;
  }

  componentWillUnmount(): void {
    Observer.off(GLOBAL_EVENT.IMAGE_ITEM_SELECTED, this.handleImageItemSelected, this);
    Observer.off(GLOBAL_EVENT.IMAGE_CLEAR_SELECTION, this.handleImageClearSelection, this);

    window.removeEventListener("keydown", this.handleKeys, false);
  }

  handleKeys(e: KeyboardEvent): void {
    if (e) {
      const key = e.keyCode || e.which;
      if (key === 65 && e.ctrlKey) this.selectAllImages();
    }
  }

  componentDidMount(): void {
    const dropZone = this.imagesTreeRef.current;
    if (dropZone) {
      dropZone.ondrop = this.onFilesDrop;

      dropZone.ondragover = () => {
        const help = this.dropHelpRef.current;
        if (help) help.className = "image-drop-help selected";
        return false;
      };

      dropZone.ondragleave = () => {
        const help = this.dropHelpRef.current;
        if (help) help.className = "image-drop-help";
        return false;
      };
    }
  }

  setImages(images: IImagesMap): void {
    this.setState({ images: images });
    Observer.emit(GLOBAL_EVENT.IMAGES_LIST_CHANGED, images);
  }

  onFilesDrop(e: DragEvent): boolean {
    e.preventDefault();

    if (e.dataTransfer!.files.length) {
      const loader = new LocalImagesLoader();
      loader.load(e.dataTransfer!.files, null, (data) => this.loadImagesComplete(data));
    }

    return false;
  }

  addImages(e: React.ChangeEvent<HTMLInputElement>): void {
    if (e.target.files!.length) {
      Observer.emit(GLOBAL_EVENT.SHOW_SHADER);

      const loader = new LocalImagesLoader();
      loader.load(e.target.files!, null, (data) => this.loadImagesComplete(data));
    }
  }

  addZip(e: React.ChangeEvent<HTMLInputElement>): void {
    const file = e.target.files![0];
    if (file) {
      Observer.emit(GLOBAL_EVENT.SHOW_SHADER);

      const loader = new ZipLoader();
      loader.load(file, null, (data) => this.loadImagesComplete(data));
    }
  }

  loadImagesComplete(data: Record<string, IImageItem> = {}): void {
    Observer.emit(GLOBAL_EVENT.HIDE_SHADER);

    if (PLATFORM === "web") {
      this.addImagesInputRef.current!.value = "";
      this.addZipInputRef.current!.value = "";
    }

    const names = Object.keys(data);

    if (names.length) {
      let images = this.state.images;

      for (const name of names) {
        images[name] = data[name];
      }

      images = this.sortImages(images);

      this.setState({ images: images });
      Observer.emit(GLOBAL_EVENT.IMAGES_LIST_CHANGED, images);
    }
  }

  sortImages(images: IImagesMap): IImagesMap {
    const names = Object.keys(images);
    names.sort(smartSortImages);

    const sorted: IImagesMap = {};

    for (const name of names) {
      sorted[name] = images[name];
    }

    return sorted;
  }

  clear(): void {
    const keys = Object.keys(this.state.images);
    if (keys.length) {
      const buttons = {
        yes: { caption: I18.f("YES"), callback: this.doClear },
        no: { caption: I18.f("NO") },
      };

      Observer.emit(GLOBAL_EVENT.SHOW_MESSAGE, I18.f("CLEAR_WARNING"), buttons);
    }
  }

  doClear(): void {
    Observer.emit(GLOBAL_EVENT.IMAGES_LIST_CHANGED, {});
    Observer.emit(GLOBAL_EVENT.IMAGES_LIST_SELECTED_CHANGED, []);
    this.setState({ images: {} });
  }

  selectAllImages(): void {
    const images = this.state.images;
    for (const key in images) {
      images[key].selected = true;
    }

    this.setState({ images: this.state.images });
    this.emitSelectedChanges();
  }

  removeImagesSelect(): void {
    const images = this.state.images;
    for (const key in images) {
      images[key].selected = false;
    }
  }

  getCurrentImage(): IImageItem | null {
    const images = this.state.images;
    for (const key in images) {
      if (images[key].current) return images[key];
    }

    return null;
  }

  getImageIx(image: IImageItem): number {
    let ix = 0;

    const images = this.state.images;
    for (const key in images) {
      if (images[key] === image) return ix;
      ix++;
    }

    return -1;
  }

  bulkSelectImages(to: IImageItem): void {
    const current = this.getCurrentImage();
    if (!current) {
      to.selected = true;
      return;
    }

    const fromIx = this.getImageIx(current);
    const toIx = this.getImageIx(to);

    const images = this.state.images;
    let ix = 0;
    for (const key in images) {
      if (fromIx < toIx && ix >= fromIx && ix <= toIx) images[key].selected = true;
      if (fromIx > toIx && ix <= fromIx && ix >= toIx) images[key].selected = true;
      ix++;
    }
  }

  selectImagesFolder(path: string, selected: boolean): void {
    const images = this.state.images;

    let first = false;
    for (const key in images) {
      if (key.substr(0, path.length + 1) === path + "/") {
        if (!first) {
          first = true;
          this.clearCurrentImage();
          images[key].current = true;
        }
        images[key].selected = selected;
      }
    }
  }

  clearCurrentImage(): void {
    const images = this.state.images;
    for (const key in images) {
      images[key].current = false;
    }
  }

  getFirstImageInFolder(path: string): IImageItem | null {
    const images = this.state.images;

    for (const key in images) {
      if (key.substr(0, path.length + 1) === path + "/") return images[key];
    }

    return null;
  }

  getLastImageInFolder(path: string): IImageItem | null {
    const images = this.state.images;

    let ret: IImageItem | null = null;
    for (const key in images) {
      if (key.substr(0, path.length + 1) === path + "/") ret = images[key];
    }

    return ret;
  }

  handleImageItemSelected(e: IImageItemSelectedEvent): void {
    const path = e.path;
    const images = this.state.images;

    if (e.isFolder) {
      if (e.ctrlKey) {
        this.selectImagesFolder(path, true);
      } else if (e.shiftKey) {
        let to = this.getLastImageInFolder(path);
        if (to) this.bulkSelectImages(to);

        to = this.getFirstImageInFolder(path);
        if (to) {
          this.bulkSelectImages(to);
          this.clearCurrentImage();
          to.current = true;
        }
      } else {
        this.removeImagesSelect();
        this.selectImagesFolder(path, true);
      }
    } else {
      const image = images[path];
      if (image) {
        if (e.ctrlKey) {
          image.selected = !image.selected;
        } else if (e.shiftKey) {
          this.bulkSelectImages(image);
        } else {
          this.removeImagesSelect();
          image.selected = true;
        }

        this.clearCurrentImage();
        image.current = true;
      }
    }

    this.setState({ images: images });

    this.emitSelectedChanges();
  }

  handleImageClearSelection(): void {
    this.removeImagesSelect();
    this.clearCurrentImage();
    this.setState({ images: this.state.images });
    this.emitSelectedChanges();
  }

  emitSelectedChanges(): void {
    const selected: string[] = [];

    const images = this.state.images;

    for (const key in images) {
      if (images[key].selected) selected.push(key);
    }

    Observer.emit(GLOBAL_EVENT.IMAGES_LIST_SELECTED_CHANGED, selected);
  }

  createImagesFolder(name: string = "", path: string = ""): IImagesTreeItem {
    return {
      isFolder: true,
      selected: false,
      name: name,
      path: path,
      items: [],
    };
  }

  getImageSubFolder(root: IImagesTreeItem, parts: string[]): IImagesTreeItem {
    parts = parts.slice();

    let folder: IImagesTreeItem | null = null;

    while (parts.length) {
      const name = parts.shift()!;

      folder = null;

      for (const item of root.items!) {
        if (item.isFolder && item.name === name) {
          folder = item;
          break;
        }
      }

      if (!folder) {
        const p: string[] = [];
        if (root.path) p.unshift(root.path);
        p.push(name);

        folder = this.createImagesFolder(name, p.join("/"));
        root.items!.push(folder);
      }

      root = folder;
    }

    return folder || root;
  }

  getImagesTree(): IImagesTreeItem {
    const res = this.createImagesFolder();

    const keys = Object.keys(this.state.images);

    for (const key of keys) {
      const parts = key.split("/");
      const name = parts.pop()!;
      const folder = this.getImageSubFolder(res, parts);

      folder.items!.push({
        img: this.state.images[key],
        path: key,
        name: name,
      });

      if (this.state.images[key].selected) folder.selected = true;
    }

    return res;
  }

  deleteSelectedImages(): void {
    let images = this.state.images;

    let deletedCount = 0;

    const keys = Object.keys(images);
    for (const key of keys) {
      if (images[key].selected) {
        deletedCount++;
        delete images[key];
      }
    }

    if (deletedCount > 0) {
      images = this.sortImages(images);

      this.setState({ images: images });
      Observer.emit(GLOBAL_EVENT.IMAGES_LIST_CHANGED, images);
    }
  }

  renderWebButtons(): React.ReactElement {
    return (
      <span>
        <div className="btn back-800 border-color-gray color-white file-upload" title={I18.f("ADD_IMAGES_TITLE")}>
          {I18.f("ADD_IMAGES")}
          <input type="file" ref={this.addImagesInputRef} multiple accept="image/png,image/jpg,image/jpeg,image/gif" onChange={this.addImages} />
        </div>

        <div className="btn back-800 border-color-gray color-white file-upload" title={I18.f("ADD_ZIP_TITLE")}>
          {I18.f("ADD_ZIP")}
          <input type="file" ref={this.addZipInputRef} accept=".zip,application/octet-stream,application/zip,application/x-zip,application/x-zip-compressed" onChange={this.addZip} />
        </div>
      </span>
    );
  }

  render(): React.ReactElement {
    const data = this.getImagesTree();

    const dropHelp =
      Object.keys(this.state.images).length > 0 ? null : (
        <div ref={this.dropHelpRef} className="image-drop-help">
          {I18.f("IMAGE_DROP_HELP")}
        </div>
      );

    return (
      <div className="images-list border-color-gray back-white">
        <div className="images-controllers border-color-gray">
          {this.renderWebButtons()}

          <div className="btn back-800 border-color-gray color-white" onClick={this.deleteSelectedImages} title={I18.f("DELETE_TITLE")}>
            {I18.f("DELETE")}
          </div>
          <div className="btn back-800 border-color-gray color-white" onClick={this.clear} title={I18.f("CLEAR_TITLE")}>
            {I18.f("CLEAR")}
          </div>

          <hr />
        </div>

        <div ref={this.imagesTreeRef} className="images-tree">
          <ImagesTree data={data} />
          {dropHelp}
        </div>
      </div>
    );
  }
}

export default ImagesList;
