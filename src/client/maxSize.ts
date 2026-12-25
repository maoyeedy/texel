// Max Size is a hard ceiling. With Power of Two a typed size rounds down (1500 -> 1024);
// 0 means no limit and the sheet rounds up around its content.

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
  if (!typed || typed <= 0) return 0;
  return powerOfTwo ? powerOfTwoBelow(typed) : typed;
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
  const limitWidth = sizeLimit(width, powerOfTwo);
  const limitHeight = sizeLimit(height, powerOfTwo);
  const need = (size: number): number => (powerOfTwo ? powerOfTwoAbove(size) : size);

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
    rounded: limitWidth !== width || limitHeight !== height,
    useWidth,
    useHeight,
  };
}
