// Minimal canvas abstraction for headless CLI use under bun compile (AOT).
// Implements just the 2D context surface used by src/client/utils/TextureRenderer.ts
// and src/client/utils/Trimmer.ts: clearRect, drawImage (all three forms),
// getImageData, putImageData, save/restore/translate/rotate/scale and toDataURL.
// Pixels are stored as raw RGBA in a Uint8ClampedArray; drawImage uses
// inverse-transform nearest-neighbor sampling with source-over blending, so
// rotated sprite rendering matches browser canvas semantics.

import { encodePng } from "./png.ts";

/** Anything drawable: decoded images and CliCanvas instances alike. */
export interface ICanvasImageSource {
  readonly width: number;
  readonly height: number;
  /** RGBA pixels, row-major. */
  readonly data: Uint8ClampedArray;
}

export interface IImageData {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

// Affine transform [a, b, c, d, e, f]: x' = a*x + c*y + e, y' = b*x + d*y + f.
type Matrix = [number, number, number, number, number, number];

const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];

/** Source-over compositing of one RGBA pixel onto the destination. */
function blendPixel(dst: Uint8ClampedArray, dOff: number, src: Uint8ClampedArray, sOff: number): void {
  const sa = src[sOff + 3];
  if (sa === 0) return;

  if (sa === 255) {
    dst[dOff] = src[sOff];
    dst[dOff + 1] = src[sOff + 1];
    dst[dOff + 2] = src[sOff + 2];
    dst[dOff + 3] = 255;
    return;
  }

  const da = dst[dOff + 3];
  const saF = sa / 255;
  const daF = da / 255;
  const outA = saF + daF * (1 - saF);
  if (outA <= 0) {
    dst[dOff + 3] = 0;
    return;
  }

  const srcK = saF / outA;
  const dstK = (daF * (1 - saF)) / outA;
  dst[dOff] = src[sOff] * srcK + dst[dOff] * dstK;
  dst[dOff + 1] = src[sOff + 1] * srcK + dst[dOff + 1] * dstK;
  dst[dOff + 2] = src[sOff + 2] * srcK + dst[dOff + 2] * dstK;
  dst[dOff + 3] = outA * 255;
}

export class CliRenderingContext {
  private canvas: CliCanvas;
  private matrix: Matrix = [...IDENTITY];
  private stack: Matrix[] = [];

  constructor(canvas: CliCanvas) {
    this.canvas = canvas;
  }

  save(): void {
    this.stack.push([...this.matrix]);
  }

  restore(): void {
    const mat = this.stack.pop();
    if (mat) this.matrix = mat;
  }

  translate(x: number, y: number): void {
    const [a, b, c, d, e, f] = this.matrix;
    this.matrix = [a, b, c, d, e + a * x + c * y, f + b * x + d * y];
  }

  rotate(angle: number): void {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const [a, b, c, d, e, f] = this.matrix;
    this.matrix = [a * cos + c * sin, b * cos + d * sin, c * cos - a * sin, d * cos - b * sin, e, f];
  }

  scale(x: number, y: number): void {
    const [a, b, c, d, e, f] = this.matrix;
    this.matrix = [a * x, b * x, c * y, d * y, e, f];
  }

  /**
   * Iterate the device pixels whose centers map inside the given user-space
   * rectangle under the current transform. The callback receives the device
   * x/y and the corresponding user-space x/y.
   */
  private forEachTransformedPixel(x: number, y: number, w: number, h: number, callback: (px: number, py: number, ux: number, uy: number) => void): void {
    const cw = this.canvas.width;
    const ch = this.canvas.height;
    if (cw === 0 || ch === 0 || w === 0 || h === 0) return;

    const [a, b, c, d, e, f] = this.matrix;
    const det = a * d - b * c;
    if (det === 0) return; // non-invertible transform

    // Device-space bounding box of the transformed user rect.
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    const corners: Array<[number, number]> = [
      [x, y],
      [x + w, y],
      [x, y + h],
      [x + w, y + h],
    ];
    for (const [ux, uy] of corners) {
      const px = a * ux + c * uy + e;
      const py = b * ux + d * uy + f;
      if (px < minX) minX = px;
      if (px > maxX) maxX = px;
      if (py < minY) minY = py;
      if (py > maxY) maxY = py;
    }

    const startX = Math.max(0, Math.floor(minX));
    const endX = Math.min(cw, Math.ceil(maxX));
    const startY = Math.max(0, Math.floor(minY));
    const endY = Math.min(ch, Math.ceil(maxY));

    for (let py = startY; py < endY; py++) {
      for (let px = startX; px < endX; px++) {
        // Device pixel center -> user space (inverse transform).
        const ddx = px + 0.5 - e;
        const ddy = py + 0.5 - f;
        const ux = (d * ddx - c * ddy) / det;
        const uy = (-b * ddx + a * ddy) / det;

        if (ux < x || ux >= x + w || uy < y || uy >= y + h) continue;
        callback(px, py, ux, uy);
      }
    }
  }

  clearRect(x: number, y: number, w: number, h: number): void {
    const dst = this.canvas.data;
    const cw = this.canvas.width;
    this.forEachTransformedPixel(x, y, w, h, (px, py) => {
      const off = (py * cw + px) * 4;
      dst[off] = 0;
      dst[off + 1] = 0;
      dst[off + 2] = 0;
      dst[off + 3] = 0;
    });
  }

  drawImage(source: ICanvasImageSource, dx: number, dy: number): void;
  drawImage(source: ICanvasImageSource, dx: number, dy: number, dw: number, dh: number): void;
  drawImage(source: ICanvasImageSource, sx: number, sy: number, sw: number, sh: number, dx: number, dy: number, dw: number, dh: number): void;
  drawImage(source: ICanvasImageSource, ...args: number[]): void {
    let sx = 0;
    let sy = 0;
    let sw = source.width;
    let sh = source.height;
    let dx = 0;
    let dy = 0;
    let dw = sw;
    let dh = sh;

    if (args.length === 2) {
      [dx, dy] = args;
    } else if (args.length === 4) {
      [dx, dy, dw, dh] = args;
    } else if (args.length === 8) {
      [sx, sy, sw, sh, dx, dy, dw, dh] = args;
    } else {
      throw new Error(`drawImage: unsupported argument count ${args.length}`);
    }

    const srcData = source.data;
    const srcW = source.width;
    const srcH = source.height;
    const dst = this.canvas.data;
    const cw = this.canvas.width;

    this.forEachTransformedPixel(dx, dy, dw, dh, (px, py, ux, uy) => {
      const fx = (ux - dx) / dw;
      const fy = (uy - dy) / dh;
      let tx = Math.floor(sx + fx * sw);
      let ty = Math.floor(sy + fy * sh);
      if (tx < 0) tx = 0;
      else if (tx >= srcW) tx = srcW - 1;
      if (ty < 0) ty = 0;
      else if (ty >= srcH) ty = srcH - 1;

      blendPixel(dst, (py * cw + px) * 4, srcData, (ty * srcW + tx) * 4);
    });
  }

  getImageData(x: number, y: number, w: number, h: number): IImageData {
    const cw = this.canvas.width;
    const ch = this.canvas.height;
    const src = this.canvas.data;
    const out = new Uint8ClampedArray(w * h * 4);

    for (let row = 0; row < h; row++) {
      const sy = y + row;
      for (let col = 0; col < w; col++) {
        const sx = x + col;
        if (sx < 0 || sy < 0 || sx >= cw || sy >= ch) continue; // stays transparent black
        const sOff = (sy * cw + sx) * 4;
        const dOff = (row * w + col) * 4;
        out[dOff] = src[sOff];
        out[dOff + 1] = src[sOff + 1];
        out[dOff + 2] = src[sOff + 2];
        out[dOff + 3] = src[sOff + 3];
      }
    }

    return { data: out, width: w, height: h };
  }

  putImageData(imageData: IImageData, dx: number, dy: number): void {
    const cw = this.canvas.width;
    const ch = this.canvas.height;
    const dst = this.canvas.data;

    for (let row = 0; row < imageData.height; row++) {
      const py = dy + row;
      for (let col = 0; col < imageData.width; col++) {
        const px = dx + col;
        if (px < 0 || py < 0 || px >= cw || py >= ch) continue;
        const sOff = (row * imageData.width + col) * 4;
        const dOff = (py * cw + px) * 4;
        dst[dOff] = imageData.data[sOff];
        dst[dOff + 1] = imageData.data[sOff + 1];
        dst[dOff + 2] = imageData.data[sOff + 2];
        dst[dOff + 3] = imageData.data[sOff + 3];
      }
    }
  }
}

export class CliCanvas implements ICanvasImageSource {
  private _width = 0;
  private _height = 0;
  private _data: Uint8ClampedArray = new Uint8ClampedArray(0);
  private _context: CliRenderingContext | null = null;

  get width(): number {
    return this._width;
  }
  set width(value: number) {
    this._width = Math.max(0, Math.floor(value));
    this.allocate();
  }

  get height(): number {
    return this._height;
  }
  set height(value: number) {
    this._height = Math.max(0, Math.floor(value));
    this.allocate();
  }

  get data(): Uint8ClampedArray {
    return this._data;
  }

  private allocate(): void {
    this._data = new Uint8ClampedArray(this._width * this._height * 4);
  }

  getContext(kind: string): CliRenderingContext | null {
    if (kind !== "2d") return null;
    if (!this._context) this._context = new CliRenderingContext(this);
    return this._context;
  }

  toDataURL(type: string = "image/png"): string {
    if (type !== "image/png") {
      throw new Error(`CliCanvas: unsupported data URL type ${type}`);
    }
    const png = encodePng(this._width, this._height, this._data);
    return "data:image/png;base64," + Buffer.from(png).toString("base64");
  }
}

/**
 * Install the minimal document/window globals that the client packing code
 * (Trimmer, TextureRenderer) expects. Must be called before PackProcessor.pack()
 * or any TextureRenderer is constructed.
 */
export function installDomShim(): void {
  const g = globalThis as unknown as Record<string, unknown>;

  if (typeof g.document === "undefined") {
    g.document = {
      createElement: (tag: string): unknown => {
        if (tag === "canvas") return new CliCanvas();
        return { style: {} };
      },
    };
  }

  if (typeof g.window === "undefined") {
    g.window = globalThis;
  }
}
