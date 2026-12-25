// Max Size is a hard ceiling. With Power of Two a typed size rounds down (1500 -> 1024);
// 0 means no limit and the sheet rounds up around its content.

/** The largest sheet side: the largest square a browser canvas draws, and Unity's largest texture. */
export const MAX_SIDE = 16384;

/** A typed size as a whole number from 0 (no limit) to MAX_SIDE. */
export function clampSide(typed: number): number {
  return typed > 0 ? Math.min(Math.floor(typed), MAX_SIDE) : 0;
}

export function powerOfTwoBelow(value: number): number {
  let result = 1;
  while (result * 2 <= value) result *= 2;
  return result;
}

export function powerOfTwoAbove(value: number): number {
  let result = 1;
  while (result < value) result *= 2;
  return result;
}

/** What a typed size allows for one sheet; 0 is no limit. */
export function sizeLimit(typed: number | undefined, powerOfTwo: boolean | undefined): number {
  const side = clampSide(typed || 0);
  if (!side) return 0;
  return powerOfTwo ? powerOfTwoBelow(side) : side;
}

/** A sprite that no sheet of the allowed size can hold; w and h include padding and extrude. */
export interface IBlockedSprite {
  file: string;
  w: number;
  h: number;
}

export interface ISizeSettings {
  width?: number;
  height?: number;
  powerOfTwo?: boolean;
}

/** What is wrong with the typed Max Size, and the smallest change that fixes it. */
export interface ISizeFix {
  /** The largest blocked sprite. */
  worst: IBlockedSprite;
  /** Allowed sheet size; 0 is no limit. */
  limitWidth: number;
  limitHeight: number;
  wide: boolean;
  high: boolean;
  /** Power of Two made the limit smaller than what was typed. */
  rounded: boolean;
  /** Typed sizes that hold every sprite. */
  useWidth: number;
  useHeight: number;
}

export function sizeFix(blocked: IBlockedSprite[], settings: ISizeSettings): ISizeFix | null {
  if (!blocked.length) return null;

  const { powerOfTwo } = settings;
  const width = settings.width || 0;
  const height = settings.height || 0;
  const typedWidth = sizeLimit(width, powerOfTwo);
  const typedHeight = sizeLimit(height, powerOfTwo);
  // No limit still ends at MAX_SIDE.
  const limitWidth = typedWidth || (blocked.some((sprite) => sprite.w > MAX_SIDE) ? MAX_SIDE : 0);
  const limitHeight = typedHeight || (blocked.some((sprite) => sprite.h > MAX_SIDE) ? MAX_SIDE : 0);
  const need = (size: number): number => clampSide(powerOfTwo ? powerOfTwoAbove(size) : size);

  let worst = blocked[0];
  let useWidth = width;
  let useHeight = height;

  for (const sprite of blocked) {
    if (sprite.w * sprite.h > worst.w * worst.h) worst = sprite;
    if (limitWidth && sprite.w > limitWidth) useWidth = Math.max(useWidth, need(sprite.w));
    if (limitHeight && sprite.h > limitHeight) useHeight = Math.max(useHeight, need(sprite.h));
  }

  return {
    worst,
    limitWidth,
    limitHeight,
    wide: limitWidth > 0 && blocked.some((sprite) => sprite.w > limitWidth),
    high: limitHeight > 0 && blocked.some((sprite) => sprite.h > limitHeight),
    rounded: typedWidth !== width || typedHeight !== height,
    useWidth,
    useHeight,
  };
}
