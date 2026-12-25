import type { IPackedRect } from "../types.ts";

/** A loaded image entry with the selection flags managed by the list. */
export interface IImageItem extends HTMLImageElement {
  _base64?: string;
  fsPath?: { name: string; path: string; folder: string };
  selected?: boolean;
  current?: boolean;
}

export type IImagesMap = Record<string, IImageItem>;

/** A single message box button descriptor. */
export interface IMessageBoxButton {
  caption: string;
  callback?: () => void;
}

export interface IMessageBoxDescriptor {
  content: unknown;
  buttons: Record<string, IMessageBoxButton> | null;
  packError?: boolean;
  title?: string;
}

/** A packed sheet as delivered to the view components: rects + rendered canvas. */
export interface IPackedSheetData {
  data: IPackedRect[];
  buffer: HTMLCanvasElement;
}
