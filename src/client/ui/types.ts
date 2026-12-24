import type { IPackedRect } from "../types.ts";

/** A loaded image entry with the selection flags managed by the list. */
export interface IImageItem extends HTMLImageElement {
  _base64?: string;
  fsPath?: { name: string; path: string; folder: string };
  selected?: boolean;
  current?: boolean;
}

export type IImagesMap = Record<string, IImageItem>;

/** Image entry as rendered by a tree leaf item. */
export interface IImagesTreeImage {
  src: string;
  selected?: boolean;
  current?: boolean;
}

/** A node of the images tree: either a folder (with items) or a file leaf (with img). */
export interface IImagesTreeItem {
  isFolder?: boolean;
  selected?: boolean;
  name: string;
  path: string;
  items?: IImagesTreeItem[];
  img?: IImagesTreeImage;
}

/** A single message box button descriptor. */
export interface IMessageBoxButton {
  caption: string;
  callback?: () => void;
}

export interface IMessageBoxDescriptor {
  content: unknown;
  buttons: Record<string, IMessageBoxButton> | null;
  packError?: boolean;
}

/** A packed sheet as delivered to the view components: rects + rendered canvas. */
export interface IPackedSheetData {
  data: IPackedRect[];
  buffer: HTMLCanvasElement;
}
