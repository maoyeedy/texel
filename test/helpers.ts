import { encodePng } from "../src/cli/png.ts";
import type { IImageMap } from "../src/client/types.ts";

/** Transparent margins around the opaque art of a test sprite. */
export interface IMargins {
  left?: number;
  top?: number;
  right?: number;
  bottom?: number;
}

export interface ITestImage {
  width: number;
  height: number;
  data: Uint8ClampedArray;
  _base64: string;
}

/** A sprite whose opaque pixels all differ, so a wrong offset or rotation shows up. */
export function sprite(width: number, height: number, margins: IMargins = {}, seed: number = 0): ITestImage {
  const { left = 0, top = 0, right = 0, bottom = 0 } = margins;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = top; y < height - bottom; y++) {
    for (let x = left; x < width - right; x++) data.set([x + 1, y + 1, seed, 255], (y * width + x) * 4);
  }
  return { width, height, data, _base64: `${seed}:${width}x${height}:${left},${top},${right},${bottom}` };
}

export function imageMap(images: Record<string, ITestImage>): IImageMap {
  return images as unknown as IImageMap;
}

export function pixel(image: { width: number; data: Uint8ClampedArray }, x: number, y: number): number[] {
  const offset = (y * image.width + x) * 4;
  return [...image.data.subarray(offset, offset + 4)];
}

export function pngBytes(image: ITestImage): Uint8Array {
  return encodePng(image.width, image.height, image.data);
}
