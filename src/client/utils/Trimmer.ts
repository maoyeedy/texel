import type { IPackedRect } from "../types.ts";

interface ISpaces {
  left: number;
  right: number;
  top: number;
  bottom: number;
  empty: boolean;
}

class Trimmer {
  constructor() {}

  static getAlpha(data: Uint8ClampedArray, width: number, x: number, y: number): number {
    return data[y * (width * 4) + x * 4 + 3];
  }

  static getLeftSpace(data: Uint8ClampedArray, width: number, height: number, threshold: number = 0): number {
    for (let x = 0; x < width; x++) {
      for (let y = 0; y < height; y++) {
        if (this.getAlpha(data, width, x, y) > threshold) {
          return x;
        }
      }
    }

    return 0;
  }

  static getRightSpace(data: Uint8ClampedArray, width: number, height: number, threshold: number = 0): number {
    for (let x = width - 1; x >= 0; x--) {
      for (let y = 0; y < height; y++) {
        if (this.getAlpha(data, width, x, y) > threshold) {
          return width - x - 1;
        }
      }
    }

    return 0;
  }

  static getTopSpace(data: Uint8ClampedArray, width: number, height: number, threshold: number = 0): number {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (this.getAlpha(data, width, x, y) > threshold) {
          return y;
        }
      }
    }

    return 0;
  }

  static getBottomSpace(data: Uint8ClampedArray, width: number, height: number, threshold: number = 0): number {
    for (let y = height - 1; y >= 0; y--) {
      for (let x = 0; x < width; x++) {
        if (this.getAlpha(data, width, x, y) > threshold) {
          return height - y - 1;
        }
      }
    }

    return 0;
  }

  /** Reading every pixel is the slow part of a pack, so each image is measured once per threshold. */
  private static cache = new WeakMap<object, Map<number, ISpaces>>();

  private static measure(img: HTMLImageElement, threshold: number, canvas: () => HTMLCanvasElement): ISpaces {
    let byThreshold = this.cache.get(img);
    if (!byThreshold) this.cache.set(img, (byThreshold = new Map<number, ISpaces>()));
    const known = byThreshold.get(threshold);
    if (known) return known;

    const cns = canvas();
    const ctx = cns.getContext("2d")!;

    cns.width = img.width;
    cns.height = img.height;

    ctx.clearRect(0, 0, img.width, img.height);

    ctx.drawImage(img, 0, 0, img.width, img.height, 0, 0, img.width, img.height);

    const data = ctx.getImageData(0, 0, img.width, img.height).data;

    const spaces = { left: 0, right: 0, top: 0, bottom: 0, empty: false };

    spaces.left = this.getLeftSpace(data, img.width, img.height, threshold);
    // getLeftSpace also returns 0 for an image without a single opaque pixel.
    if (spaces.left !== img.width) {
      spaces.right = this.getRightSpace(data, img.width, img.height, threshold);
      spaces.top = this.getTopSpace(data, img.width, img.height, threshold);
      spaces.bottom = this.getBottomSpace(data, img.width, img.height, threshold);
    } else {
      spaces.empty = true;
    }

    byThreshold.set(threshold, spaces);
    return spaces;
  }

  static trim(rects: IPackedRect[], threshold: number = 0): void {
    let cns: HTMLCanvasElement | null = null;
    const canvas = (): HTMLCanvasElement => (cns ??= document.createElement("canvas"));

    for (const item of rects) {
      const img = item.image!;
      const spaces = this.measure(img, threshold, canvas);

      if (!spaces.empty) {
        if (spaces.left > 0 || spaces.right > 0 || spaces.top > 0 || spaces.bottom > 0) {
          item.trimmed = true;
          item.spriteSourceSize.x = spaces.left;
          item.spriteSourceSize.y = spaces.top;
          item.spriteSourceSize.w = img.width - spaces.left - spaces.right;
          item.spriteSourceSize.h = img.height - spaces.top - spaces.bottom;
        }
      } else {
        item.trimmed = true;
        item.spriteSourceSize.x = 0;
        item.spriteSourceSize.y = 0;
        item.spriteSourceSize.w = 1;
        item.spriteSourceSize.h = 1;
      }

      if (item.trimmed) {
        item.frame.w = item.spriteSourceSize.w;
        item.frame.h = item.spriteSourceSize.h;
      }
    }
  }
}

export default Trimmer;
