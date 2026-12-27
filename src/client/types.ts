// Shared type definitions for the texture packer.
// All converted modules import their types from here.

import type { IPackerClass } from "./packers/Packer.ts";

/** A rectangle with position and dimensions. */
export interface IRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Frame info for a packed sprite. */
export interface IFrame {
  x: number;
  y: number;
  w: number;
  h: number;
  hw?: number;
  hh?: number;
}

/** Source size of a sprite before trimming. */
export interface ISourceSize {
  w: number;
  h: number;
}

/** Sprite source size within the original image (after trimming). */
export interface ISpriteSourceSize {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** A single sprite rect as passed through the packing pipeline. */
export interface IPackedRect {
  name: string;
  file?: string;
  originalFile?: string;
  frame: IFrame;
  rotated: boolean;
  trimmed: boolean;
  spriteSourceSize: ISpriteSourceSize;
  sourceSize: ISourceSize;
  image?: HTMLImageElement & { _base64?: string };
  identical?: IPackedRect;
  cloned?: boolean;
  skipRender?: boolean;
  first?: boolean;
  last?: boolean;
}

/** Options controlling the packing operation. */
export interface IPackOptions {
  width?: number;
  height?: number;
  padding?: number;
  extrude?: number;
  scale?: number;
  powerOfTwo?: boolean;
  fixedSize?: boolean;
  allowRotation?: boolean;
  allowTrim?: boolean;
  detectIdentical?: boolean;
  alphaThreshold?: number;
  trimMode?: string;
  packer?: IPackerClass | string;
  packerMethod?: string;
  exporter?: IExporterDef;
  filter?: string;
  textureName?: string;
  textureFormat?: string;
  fileName?: string;
  savePath?: string;
  removeFileExtension?: boolean;
  prependFolderName?: boolean;
  base64Export?: boolean;
  trimSpriteNames?: boolean;
  pixelsPerUnit?: number;
  filterMode?: string;
  tinify?: boolean;
  tinifyKey?: string;
  [key: string]: unknown;
}

/** Exporter definition from list.json. */
export interface IExporterDef {
  type: string;
  description: string;
  allowTrim: boolean;
  allowRotation: boolean;
  template: string;
  fileExt: string;
  predefined?: boolean;
  content?: string;
}

/** Data handed to exporter templates. */
export interface IExporterTemplateData {
  rects: IPackedRect[];
  config: Record<string, unknown>;
  appInfo: {
    displayName: string;
    version: string;
    url: string;
  };
}

/** A loaded image entry keyed by file name. */
export interface IImageEntry {
  name: string;
  url: string;
  fsPath?: { name: string; path: string; folder: string };
  width: number;
  height: number;
  _base64?: string;
}

/** Map of loaded images keyed by file name. */
export type IImageMap = Record<string, HTMLImageElement & { _base64?: string; width: number; height: number }>;

/** Result of a pack operation: array of sheets, each an array of rects. */
export type IPackResult = IPackedRect[][];

/** A file to be exported/downloaded. */
export interface IExportFile {
  name: string;
  content: string;
  base64?: boolean;
}

/** Splitter result item. */
export interface ISplitItem {
  name: string;
  frame: IFrame;
  spriteSourceSize: ISpriteSourceSize;
  sourceSize: ISourceSize;
  trimmed: boolean;
  rotated: boolean;
}

/** Options for the splitter. */
export interface ISplitOptions {
  width: number;
  height: number;
  padding: number;
  textureWidth: number;
  textureHeight: number;
}
