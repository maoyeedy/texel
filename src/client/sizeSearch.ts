// Packers fill a large bin along its edges, so a few small sprites end up as a mostly empty or long
// thin sheet. This tries smaller bins for such a sheet.

import { powerOfTwoAbove } from "./maxSize.ts";
import type { IPackedRect } from "./types.ts";

/** A sheet at least this full is left as it is. */
const MIN_FILL = 0.85;
/** So is one whose sides differ by at most this factor. */
const MAX_ASPECT = 4;
/** Area growth from one try to the next. */
const GROWTH = 1.03;
/** Tries for a small sheet; a large one gets fewer, as each try takes about as long as its first pack. */
const MAX_TRIES = 24;
const FULL_TRIES_UP_TO = 600;

interface ISize {
  width: number;
  height: number;
}

export interface ISearch {
  /** The largest bin allowed. */
  bin: ISize;
  powerOfTwo: boolean;
  allowRotation: boolean;
  /** Packs into a bin of this size and returns what was placed. */
  pack: (rects: IPackedRect[], size: ISize) => IPackedRect[];
}

/** By count and never by the clock, so that the same sprites always give the same file. */
function tryBudget(count: number): number {
  return Math.max(1, Math.min(MAX_TRIES, Math.floor(MAX_TRIES * (FULL_TRIES_UP_TO / count) ** 2)));
}

/** The sheet around placed rects; their frames still hold padding and extrude. */
function extent(rects: IPackedRect[], powerOfTwo: boolean): ISize {
  let width = 0;
  let height = 0;
  for (const { frame, rotated } of rects) {
    width = Math.max(width, frame.x + (rotated ? frame.h : frame.w));
    height = Math.max(height, frame.y + (rotated ? frame.w : frame.h));
  }
  return powerOfTwo ? { width: powerOfTwoAbove(width), height: powerOfTwoAbove(height) } : { width, height };
}

const isStrip = ({ width, height }: ISize): boolean => Math.max(width, height) > MAX_ASPECT * Math.min(width, height);

/** Bins to try, smallest first: squares where the limits and the largest sprite allow. */
function candidates(area: number, maxArea: number, least: ISize, { bin, powerOfTwo }: ISearch): ISize[] {
  const found: ISize[] = [];
  if (powerOfTwo) {
    for (let width = 1; width <= bin.width; width *= 2) {
      for (let height = 1; height <= bin.height; height *= 2) {
        const fits = width >= least.width && height >= least.height;
        if (fits && width * height >= area && width * height <= maxArea) found.push({ width, height });
      }
    }
    return found.sort((a, b) => a.width * a.height - b.width * b.height || Math.max(a.width, a.height) - Math.max(b.width, b.height) || a.width - b.width);
  }

  const within = (value: number, low: number, high: number): number => Math.max(low, Math.min(value, high));
  // No packer fills a square to the last pixel, so the first try is already one step above the area.
  for (let target = area * GROWTH; target <= maxArea; target *= GROWTH) {
    let width = within(Math.ceil(Math.sqrt(target)), least.width, bin.width);
    const height = within(Math.ceil(target / width), least.height, bin.height);
    width = within(Math.ceil(target / height), least.width, bin.width);
    if (width * height > maxArea) break;
    const last = found.at(-1);
    if (!last || last.width !== width || last.height !== height) found.push({ width, height });
  }
  return found;
}

/**
 * Bins of other shapes for a strip that no square can hold, such as 7x6 for 40 equal tiles: whole
 * multiples of the widest sprite as widths, the one that wastes least and is squarest first.
 */
function shapes(area: number, maxArea: number, least: ISize, { bin }: ISearch): ISize[] {
  const found: { size: ISize; estimate: number; aspect: number }[] = [];
  for (let width = least.width; width <= bin.width && width * least.height <= maxArea; width += least.width) {
    const height = Math.min(bin.height, MAX_ASPECT * width, Math.floor(maxArea / width));
    if (height < least.height || width > MAX_ASPECT * height || width * height < area) continue;
    // Exact for equal tiles: the rows they need in this width.
    const needed = Math.ceil(area / width / least.height) * least.height;
    found.push({ size: { width, height }, estimate: width * needed, aspect: Math.max(width / needed, needed / width) });
  }
  return found.sort((a, b) => a.estimate - b.estimate || a.aspect - b.aspect || a.size.width - b.size.width).map(({ size }) => size);
}

/**
 * `placed` took every rect of `input`. Returns it, or the same rects placed on a smaller sheet: positions
 * go back onto the objects of `input`, which duplicates point at.
 */
export function searchSmallerSheet(placed: IPackedRect[], input: IPackedRect[], search: ISearch): IPackedRect[] {
  const sheet = extent(placed, search.powerOfTwo);
  const sheetArea = sheet.width * sheet.height;
  let area = 0;
  const least = { width: 0, height: 0 };
  for (const { frame } of input) {
    area += frame.w * frame.h;
    const short = Math.min(frame.w, frame.h);
    least.width = Math.max(least.width, search.allowRotation ? short : frame.w);
    least.height = Math.max(least.height, search.allowRotation ? short : frame.h);
  }
  const strip = isStrip(sheet);
  if (area >= MIN_FILL * sheetArea && !strip) return placed;

  // A strip may grow a little to become a sheet that can be used.
  const maxArea = strip ? sheetArea / MIN_FILL : sheetArea - 1;

  const sizes = candidates(area, maxArea, least, search);
  // Power of Two already tries every shape.
  if (strip && !search.powerOfTwo) sizes.push(...shapes(area, maxArea, least, search));

  // For a strip that no try turns into a usable sheet: the first that is at least smaller.
  let smallest: (() => IPackedRect[]) | undefined;
  for (const size of sizes.slice(0, tryBudget(input.length))) {
    const originals = new Map<IPackedRect, IPackedRect>();
    const copies = input.map((rect) => {
      const copy: IPackedRect = { ...rect, rotated: false, frame: { x: 0, y: 0, w: rect.frame.w, h: rect.frame.h } };
      originals.set(copy, rect);
      return copy;
    });
    const trial = search.pack(copies, size);
    if (trial.length !== input.length) continue;

    const next = extent(trial, search.powerOfTwo);
    const smaller = next.width * next.height < sheetArea;
    const usable = strip && !isStrip(next) && next.width * next.height <= maxArea;
    if (!smaller && !usable) continue;

    const apply = (): IPackedRect[] =>
      trial.map((copy) => {
        const rect = originals.get(copy)!;
        rect.frame.x = copy.frame.x;
        rect.frame.y = copy.frame.y;
        rect.rotated = copy.rotated;
        return rect;
      });
    if (!strip || usable) return apply();
    smallest ??= apply;
  }
  return smallest ? smallest() : placed;
}
