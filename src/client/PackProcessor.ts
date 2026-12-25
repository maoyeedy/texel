import MaxRectsBinPack from "./packers/MaxRectsBin.ts";
import OptimalPacker from "./packers/OptimalPacker.ts";
import allPackers from "./packers/index.ts";
import type { IPackerClass } from "./packers/Packer.ts";
import Trimmer from "./utils/Trimmer.ts";
import TextureRenderer from "./utils/TextureRenderer.ts";
import { MAX_SIDE, powerOfTwoAbove, sizeLimit, type IBlockedSprite } from "./maxSize.ts";
import { searchSmallerSheet } from "./sizeSearch.ts";
import type { IImageMap, IPackOptions, IPackedRect, IPackResult } from "./types.ts";

/** Error object passed to the onError callback of pack(). */
export interface IPackError {
  description: string;
  /** Every sprite that no sheet of the allowed size can hold. */
  blocked?: IBlockedSprite[];
}

/** A packer class/method/rotation combination to try. */
interface IPackerCombo {
  packerClass: IPackerClass;
  packerMethod: string;
  allowRotation: boolean | undefined;
}

function unlimited(size: number, powerOfTwo: boolean | undefined): number {
  return Math.min(powerOfTwo ? powerOfTwoAbove(size) : size, MAX_SIDE);
}

class PackProcessor {
  static detectIdentical(rects: IPackedRect[]): { rects: IPackedRect[]; identical: IPackedRect[] } {
    // With fewer than two rects no pair can match, and the original pairwise
    // scan never dereferenced image in this case; return before any image
    // read so a single rect with a missing image does not throw.
    if (rects.length < 2) {
      return { rects: rects, identical: [] };
    }

    // Single pass keyed by base64 replaces the quadratic pairwise scan. The
    // first rect in array order with a given base64 is the parent; every
    // later rect with the same base64 points at it, exactly like the pairwise
    // scan. Duplicates are grouped by parent position so the identical array
    // keeps the pairwise scan's (parent position, duplicate position) order,
    // which applyIdentical() relies on for clone append order.
    const firstPosByBase64 = new Map<string | undefined, number>();
    const duplicatesByParentPos = new Map<number, IPackedRect[]>();
    const pushed = new Set<IPackedRect>();

    for (let pos = 0; pos < rects.length; pos++) {
      const rect = rects[pos];
      const base64 = rect.image!._base64;
      const parentPos = firstPosByBase64.get(base64);
      if (parentPos === undefined) {
        firstPosByBase64.set(base64, pos);
        continue;
      }
      // Mirrors the pairwise scan's identical.indexOf(rect2) < 0 guard for
      // the pathological case of one object appearing twice in the input.
      if (pushed.has(rect)) continue;
      pushed.add(rect);
      rect.identical = rects[parentPos];
      const list = duplicatesByParentPos.get(parentPos);
      if (list === undefined) {
        duplicatesByParentPos.set(parentPos, [rect]);
      } else {
        list.push(rect);
      }
    }

    const identical: IPackedRect[] = [];
    for (let pos = 0; pos < rects.length; pos++) {
      const list = duplicatesByParentPos.get(pos);
      if (list !== undefined) {
        for (const rect of list) identical.push(rect);
      }
    }

    // Remove duplicates in place, keeping the input array identity. Deleting
    // from the set after the first match mirrors splice(indexOf(...)) when a
    // rect reference appears more than once in the input.
    if (identical.length > 0) {
      const duplicates = new Set(identical);
      let write = 0;
      for (let read = 0; read < rects.length; read++) {
        const rect = rects[read];
        if (duplicates.has(rect)) {
          duplicates.delete(rect);
          continue;
        }
        rects[write++] = rect;
      }
      rects.length = write;
    }

    return {
      rects: rects,
      identical: identical,
    };
  }

  static applyIdentical(rects: IPackedRect[], identical: IPackedRect[]): IPackedRect[] {
    const clones: IPackedRect[] = [];
    const removeIdentical: IPackedRect[] = [];

    for (const item of identical) {
      const ix = rects.indexOf(item.identical!);
      if (ix >= 0) {
        const rect = rects[ix];

        const clone: IPackedRect = Object.assign({}, rect);

        clone.name = item.name;
        clone.image = item.image;
        clone.originalFile = item.file;
        clone.skipRender = true;

        removeIdentical.push(item);
        clones.push(clone);
      }
    }

    for (const item of removeIdentical) {
      identical.splice(identical.indexOf(item), 1);
    }

    for (const item of clones) {
      item.cloned = true;
      rects.push(item);
    }

    return rects;
  }

  static pack(images: IImageMap = {}, options: IPackOptions = {}, onComplete: ((res: IPackResult) => void) | null = null, onError: ((err: IPackError) => void) | null = null): void {
    let rects: IPackedRect[] = [];

    const padding = options.padding || 0;
    const extrude = options.extrude || 0;

    let maxWidth = 0,
      maxHeight = 0;
    let minWidth = 0,
      minHeight = 0;

    let alphaThreshold = options.alphaThreshold || 0;
    if (alphaThreshold > 255) alphaThreshold = 255;

    const names = Object.keys(images).sort();

    for (const key of names) {
      const img = images[key];

      const name = key.split(".")[0];

      maxWidth += img.width;
      maxHeight += img.height;

      rects.push({
        frame: { x: 0, y: 0, w: img.width, h: img.height },
        rotated: false,
        trimmed: false,
        spriteSourceSize: { x: 0, y: 0, w: img.width, h: img.height },
        sourceSize: { w: img.width, h: img.height },
        name: name,
        file: key,
        image: img,
      });
    }

    // Stored options can still ask for trim after the exporter lost it.
    if (options.allowTrim && options.exporter?.allowTrim !== false) {
      Trimmer.trim(rects, alphaThreshold);
    }

    for (const item of rects) {
      item.frame.w += padding * 2 + extrude * 2;
      item.frame.h += padding * 2 + extrude * 2;

      minWidth = Math.max(minWidth, item.frame.w);
      minHeight = Math.max(minHeight, item.frame.h);
    }

    // Stored options can still ask for rotation after the exporter lost it.
    const allowRotation = options.allowRotation && options.exporter?.allowRotation !== false;

    // With no limit the bin only has to be large enough for everything.
    const width = sizeLimit(options.width, options.powerOfTwo) || unlimited(Math.max(maxWidth, minWidth), options.powerOfTwo);
    const height = sizeLimit(options.height, options.powerOfTwo) || unlimited(Math.max(maxHeight, minHeight), options.powerOfTwo);

    const fits = (w: number, h: number): boolean => w <= width && h <= height;
    const blocked = rects.filter(({ frame }) => !fits(frame.w, frame.h) && !(allowRotation && fits(frame.h, frame.w)));

    if (blocked.length) {
      if (onError)
        onError({
          description: `Invalid size. Min: ${minWidth}x${minHeight}`,
          blocked: blocked.map((rect) => ({ file: rect.file!, w: rect.frame.w, h: rect.frame.h })),
        });
      return;
    }

    // Some sprite only goes on the sheet turned by 90 degrees.
    const mustRotate = rects.some(({ frame }) => !fits(frame.w, frame.h));

    let identical: IPackedRect[] = [];

    if (options.detectIdentical) {
      const res = PackProcessor.detectIdentical(rects);

      rects = res.rects;
      identical = res.identical;
    }

    const getAllPackers = (): IPackerCombo[] => {
      const methods: IPackerCombo[] = [];
      for (const packerClass of allPackers) {
        if (packerClass !== OptimalPacker) {
          for (const method in packerClass.methods) {
            if (!mustRotate) methods.push({ packerClass, packerMethod: packerClass.methods[method], allowRotation: false });
            if (allowRotation) {
              methods.push({ packerClass, packerMethod: packerClass.methods[method], allowRotation: true });
            }
          }
        }
      }
      return methods;
    };

    const packerClass = (options.packer || MaxRectsBinPack) as IPackerClass;
    const packerMethod: string = options.packerMethod || MaxRectsBinPack.methods.BestShortSideFit;
    const packerCombos: IPackerCombo[] = packerClass === OptimalPacker ? getAllPackers() : [{ packerClass, packerMethod, allowRotation }];

    let optimalRes: IPackResult | undefined;
    let optimalSheets = Infinity;
    let optimalEfficiency = 0;

    let sourceArea = 0;
    for (const rect of rects) {
      sourceArea += rect.sourceSize.w * rect.sourceSize.h;
    }

    for (const combo of packerCombos) {
      const res: IPackResult = [];
      let sheetArea = 0;

      // duplicate rects if more than 1 combo since the array is mutated in pack()
      const _rects: IPackedRect[] =
        packerCombos.length > 1
          ? rects.map((rect) => {
              return Object.assign({}, rect, {
                frame: Object.assign({}, rect.frame),
                spriteSourceSize: Object.assign({}, rect.spriteSourceSize),
                sourceSize: Object.assign({}, rect.sourceSize),
              });
            })
          : rects;

      // duplicate identical if more than 1 combo and fix references to point to the
      // cloned rects since the array is mutated in applyIdentical()
      const _identical =
        packerCombos.length > 1
          ? identical.map((rect) => {
              for (const rect2 of _rects) {
                if (rect.identical!.image!._base64 === rect2.image!._base64) {
                  return Object.assign({}, rect, { identical: rect2 });
                }
              }
              return rect;
            })
          : identical;

      while (_rects.length) {
        const packer = new combo.packerClass(width, height, combo.allowRotation);
        // The packer may take what it places out of the list.
        const input = _rects.slice();
        let result: IPackedRect[] = packer.pack(_rects, combo.packerMethod);

        // Another sheet would not help: it starts just as empty as this one.
        if (result.length === 0) {
          if (onError) onError({ description: `Cannot place ${_rects[0].file} on a ${width}x${height} sheet` });
          return;
        }

        // The sheet that takes all that is left may be far emptier than it needs to be. OptimalPacker
        // compares whole packs of its own, and Fixed Size asks for this very sheet.
        if (result.length === input.length && !options.fixedSize && packerCombos.length === 1) {
          result = searchSmallerSheet(result, input, {
            bin: { width, height },
            powerOfTwo: !!options.powerOfTwo,
            allowRotation: !!combo.allowRotation,
            pack: (copies, size) => new combo.packerClass(size.width, size.height, combo.allowRotation).pack(copies, combo.packerMethod),
          });
        }

        for (const item of result) {
          item.frame.x += padding + extrude;
          item.frame.y += padding + extrude;
          item.frame.w -= padding * 2 + extrude * 2;
          item.frame.h -= padding * 2 + extrude * 2;
        }

        if (options.detectIdentical) {
          result = PackProcessor.applyIdentical(result, _identical);
        }

        res.push(result);

        for (const item of result) {
          this.removeRect(_rects, item);
        }

        const { width: sheetWidth, height: sheetHeight } = TextureRenderer.getSize(result, options);
        sheetArea += sheetWidth * sheetHeight;
      }

      const sheets = res.length;
      const efficiency = sourceArea / sheetArea;

      if (sheets < optimalSheets || (sheets === optimalSheets && efficiency > optimalEfficiency)) {
        optimalRes = res;
        optimalSheets = sheets;
        optimalEfficiency = efficiency;
      }
    }

    if (onComplete) {
      onComplete(optimalRes!);
    }
  }

  /** Removes a placed rect. Some packers already took it out of the list, and names are not unique. */
  static removeRect(rects: IPackedRect[], rect: IPackedRect): void {
    const ix = rects.indexOf(rect);
    if (ix >= 0) rects.splice(ix, 1);
  }
}

export default PackProcessor;
