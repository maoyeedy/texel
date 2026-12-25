// The stored pack settings: what they look like and what a missing or unknown value becomes.

import exporters, { getExporterByType } from "../exporters/index.ts";
import filters, { getFilterByType } from "../filters/index.ts";
import packers, { getPackerByType } from "../packers/index.ts";
import { clampSide } from "../maxSize.ts";

/**
 * Pack options as edited in the properties form.
 * exporter/packer/filter hold type names here.
 */
export interface IPackOptionsForm {
  textureName?: string;
  textureFormat?: string;
  removeFileExtension?: boolean;
  prependFolderName?: boolean;
  base64Export?: boolean;
  tinify?: boolean;
  tinifyKey?: string;
  scale?: number;
  filter?: string;
  exporter?: string;
  fileName?: string;
  savePath?: string;
  width?: number;
  height?: number;
  fixedSize?: boolean;
  powerOfTwo?: boolean;
  padding?: number;
  extrude?: number;
  allowRotation?: boolean;
  allowTrim?: boolean;
  trimMode?: string;
  alphaThreshold?: number | string;
  detectIdentical?: boolean;
  packer?: string;
  packerMethod?: string;
}

/** Form options after applyOptionsDefaults has filled in every field. */
export type IPackOptionsFull = Required<IPackOptionsForm>;

export function applyOptionsDefaults(data: IPackOptionsForm | null): IPackOptionsFull {
  if (!data) data = {};

  data.textureName = data.textureName || "texture";
  data.textureFormat = data.textureFormat || "png";
  data.removeFileExtension = data.removeFileExtension === undefined ? false : data.removeFileExtension;
  data.prependFolderName = data.prependFolderName === undefined ? true : data.prependFolderName;
  data.scale = data.scale || 1;
  data.filter = getFilterByType(data.filter!) ? data.filter : filters[0].type;
  data.exporter = getExporterByType(data.exporter!) ? data.exporter : exporters[0].type;
  data.base64Export = data.base64Export === undefined ? false : data.base64Export;
  data.tinify = data.tinify === undefined ? false : data.tinify;
  data.tinifyKey = data.tinifyKey === undefined ? "" : data.tinifyKey;
  data.fileName = data.fileName || "pack-result";
  data.savePath = data.savePath || "";
  // Clamped here too, so that a stored size beyond the limit heals itself.
  data.width = data.width === undefined ? 2048 : clampSide(data.width);
  data.height = data.height === undefined ? 2048 : clampSide(data.height);
  data.fixedSize = data.fixedSize === undefined ? false : data.fixedSize;
  data.powerOfTwo = data.powerOfTwo === undefined ? false : data.powerOfTwo;
  data.padding = data.padding === undefined ? 0 : data.padding;
  data.extrude = data.extrude === undefined ? 0 : data.extrude;
  data.allowRotation = data.allowRotation === undefined ? true : data.allowRotation;
  data.allowTrim = data.allowTrim === undefined ? true : data.allowTrim;
  data.trimMode = data.trimMode === undefined ? "trim" : data.trimMode;
  data.alphaThreshold = data.alphaThreshold || 0;
  data.detectIdentical = data.detectIdentical === undefined ? true : data.detectIdentical;
  data.packer = getPackerByType(data.packer!) ? data.packer : packers[0].type;

  const methods = Object.keys(getPackerByType(data.packer!)!.methods);
  if (!methods.includes(data.packerMethod!)) data.packerMethod = methods[0];

  return data as IPackOptionsFull;
}

/** Every setting the Inspector shows back at its default; the hidden ones stay. */
export function resetOptions(options: IPackOptionsFull): IPackOptionsFull {
  const { tinify, tinifyKey, savePath } = options;
  return { ...applyOptionsDefaults(null), tinify, tinifyKey, savePath };
}

export function sameOptions(a: IPackOptionsFull, b: IPackOptionsFull): boolean {
  // As text: the form stores Alpha Threshold as the typed string.
  return Object.entries(a).every(([key, value]) => String(b[key as keyof IPackOptionsFull]) === String(value));
}

export function isDefaultOptions(options: IPackOptionsFull): boolean {
  return sameOptions(resetOptions(options), options);
}
