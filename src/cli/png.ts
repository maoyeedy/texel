// Minimal PNG decoder/encoder for headless CLI use under bun compile (AOT).
// Uses node:zlib (available in Bun runtimes and compiled binaries) instead of
// browser APIs. Supports non-interlaced PNGs of color types 0, 2, 3, 4 and 6
// at bit depths 1/2/4/8/16, and encodes 8-bit RGBA PNGs.

import { inflateSync, deflateSync } from "node:zlib";

export interface IPngImage {
  width: number;
  height: number;
  /** RGBA pixels, row-major, 4 bytes per pixel. */
  data: Uint8ClampedArray;
}

const PNG_SIGNATURE = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

// CRC32 (ISO 3309, polynomial 0xEDB88320), used for chunk checksums.
const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[n] = c >>> 0;
}

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function readUint32BE(bytes: Uint8Array, offset: number): number {
  return ((bytes[offset] << 24) | (bytes[offset + 1] << 16) | (bytes[offset + 2] << 8) | bytes[offset + 3]) >>> 0;
}

function paethPredictor(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

/** Reverse the per-scanline filters of an inflated PNG data stream. */
function unfilter(raw: Uint8Array, width: number, height: number, bitsPerPixel: number): Uint8Array {
  const rowBytes = Math.ceil((width * bitsPerPixel) / 8);
  const bpp = Math.max(1, Math.ceil(bitsPerPixel / 8));
  const out = new Uint8Array(rowBytes * height);

  let prevRow = new Uint8Array(rowBytes);
  for (let y = 0; y < height; y++) {
    const filterType = raw[y * (rowBytes + 1)];
    const rowStart = y * (rowBytes + 1) + 1;
    const row = out.subarray(y * rowBytes, (y + 1) * rowBytes);

    for (let x = 0; x < rowBytes; x++) {
      const rawByte = raw[rowStart + x];
      const left = x >= bpp ? row[x - bpp] : 0;
      const up = prevRow[x];
      const upLeft = x >= bpp ? prevRow[x - bpp] : 0;

      let value: number;
      switch (filterType) {
        case 0:
          value = rawByte;
          break;
        case 1:
          value = rawByte + left;
          break;
        case 2:
          value = rawByte + up;
          break;
        case 3:
          value = rawByte + Math.floor((left + up) / 2);
          break;
        case 4:
          value = rawByte + paethPredictor(left, up, upLeft);
          break;
        default:
          throw new Error(`PNG: unsupported filter type ${filterType} on row ${y}`);
      }
      row[x] = value & 0xff;
    }

    prevRow = row;
  }

  return out;
}

/** Extract a single sample of `bitDepth` bits from a packed scanline. */
function readPackedSample(row: Uint8Array, index: number, bitDepth: number): number {
  const bitOffset = index * bitDepth;
  const byte = row[bitOffset >> 3];
  const shift = 8 - bitDepth - (bitOffset & 7);
  const mask = (1 << bitDepth) - 1;
  return (byte >> shift) & mask;
}

/**
 * Decode a PNG file into width/height and RGBA pixels.
 * Throws on interlaced (Adam7) images or unsupported color types.
 */
export function decodePng(bytes: Uint8Array): IPngImage {
  for (let i = 0; i < 8; i++) {
    if (bytes[i] !== PNG_SIGNATURE[i]) {
      throw new Error("PNG: invalid signature");
    }
  }

  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  let interlace = 0;
  let palette: Uint8Array | null = null;
  let transparency: Uint8Array | null = null;
  const idatParts: Uint8Array[] = [];

  while (offset + 8 <= bytes.length) {
    const length = readUint32BE(bytes, offset);
    const type = String.fromCharCode(bytes[offset + 4], bytes[offset + 5], bytes[offset + 6], bytes[offset + 7]);
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;

    if (dataEnd + 4 > bytes.length) {
      throw new Error(`PNG: truncated chunk ${type}`);
    }

    const chunk = bytes.subarray(dataStart, dataEnd);

    switch (type) {
      case "IHDR":
        width = readUint32BE(chunk, 0);
        height = readUint32BE(chunk, 4);
        bitDepth = chunk[8];
        colorType = chunk[9];
        interlace = chunk[12];
        if (chunk[10] !== 0 || chunk[11] !== 0) {
          throw new Error("PNG: unsupported compression or filter method");
        }
        break;
      case "PLTE":
        palette = chunk;
        break;
      case "tRNS":
        transparency = chunk;
        break;
      case "IDAT":
        idatParts.push(chunk);
        break;
      case "IEND":
        break;
    }

    if (type === "IEND") break;
    offset = dataEnd + 4; // skip data + CRC
  }

  if (!width || !height) throw new Error("PNG: missing IHDR chunk");
  if (interlace !== 0) throw new Error("PNG: interlaced (Adam7) images are not supported");
  if (idatParts.length === 0) throw new Error("PNG: missing IDAT chunk");

  const totalIdat = idatParts.reduce((sum, part) => sum + part.length, 0);
  const compressed = new Uint8Array(totalIdat);
  let writeOffset = 0;
  for (const part of idatParts) {
    compressed.set(part, writeOffset);
    writeOffset += part.length;
  }

  const channels: Record<number, number> = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };
  if (!(colorType in channels)) {
    throw new Error(`PNG: unsupported color type ${colorType}`);
  }
  const bitsPerPixel = channels[colorType] * bitDepth;

  const raw = inflateSync(compressed);
  const pixels = unfilter(raw, width, height, bitsPerPixel);

  const rowBytes = Math.ceil((width * bitsPerPixel) / 8);
  const out = new Uint8ClampedArray(width * height * 4);
  const grayMax = (1 << bitDepth) - 1;

  for (let y = 0; y < height; y++) {
    const row = pixels.subarray(y * rowBytes, (y + 1) * rowBytes);

    for (let x = 0; x < width; x++) {
      const outOffset = (y * width + x) * 4;

      if (colorType === 6) {
        // RGBA
        if (bitDepth === 8) {
          out[outOffset] = row[x * 4];
          out[outOffset + 1] = row[x * 4 + 1];
          out[outOffset + 2] = row[x * 4 + 2];
          out[outOffset + 3] = row[x * 4 + 3];
        } else {
          // 16-bit: keep the high byte of each channel
          out[outOffset] = row[x * 8];
          out[outOffset + 1] = row[x * 8 + 2];
          out[outOffset + 2] = row[x * 8 + 4];
          out[outOffset + 3] = row[x * 8 + 6];
        }
      } else if (colorType === 2) {
        // RGB
        const step = bitDepth === 8 ? 3 : 6;
        out[outOffset] = row[x * step];
        out[outOffset + 1] = row[x * step + (bitDepth === 8 ? 1 : 2)];
        out[outOffset + 2] = row[x * step + (bitDepth === 8 ? 2 : 4)];
        out[outOffset + 3] = 255;

        if (transparency && transparency.length >= 6) {
          const tr = (transparency[0] << 8) | transparency[1];
          const tg = (transparency[2] << 8) | transparency[3];
          const tb = (transparency[4] << 8) | transparency[5];
          const sr = bitDepth === 16 ? (row[x * step] << 8) | row[x * step + 1] : row[x * step];
          const sg = bitDepth === 16 ? (row[x * step + 2] << 8) | row[x * step + 3] : row[x * step + 1];
          const sb = bitDepth === 16 ? (row[x * step + 4] << 8) | row[x * step + 5] : row[x * step + 2];
          if (sr === tr && sg === tg && sb === tb) out[outOffset + 3] = 0;
        }
      } else if (colorType === 0) {
        // Grayscale
        let gray: number;
        if (bitDepth === 8) gray = row[x];
        else if (bitDepth === 16) gray = row[x * 2];
        else gray = Math.round((readPackedSample(row, x, bitDepth) * 255) / grayMax);

        out[outOffset] = gray;
        out[outOffset + 1] = gray;
        out[outOffset + 2] = gray;
        out[outOffset + 3] = 255;

        if (transparency && transparency.length >= 2) {
          const transparentGray = (transparency[0] << 8) | transparency[1];
          const sample = bitDepth === 16 ? (row[x * 2] << 8) | row[x * 2 + 1] : bitDepth === 8 ? row[x] : readPackedSample(row, x, bitDepth);
          if (sample === transparentGray) out[outOffset + 3] = 0;
        }
      } else if (colorType === 4) {
        // Grayscale + alpha
        if (bitDepth === 8) {
          const gray = row[x * 2];
          out[outOffset] = gray;
          out[outOffset + 1] = gray;
          out[outOffset + 2] = gray;
          out[outOffset + 3] = row[x * 2 + 1];
        } else {
          const gray = row[x * 4];
          out[outOffset] = gray;
          out[outOffset + 1] = gray;
          out[outOffset + 2] = gray;
          out[outOffset + 3] = row[x * 4 + 2];
        }
      } else {
        // colorType 3: palette
        if (!palette) throw new Error("PNG: palette image missing PLTE chunk");
        const index = bitDepth === 8 ? row[x] : readPackedSample(row, x, bitDepth);
        const pOffset = index * 3;
        if (pOffset + 2 >= palette.length) throw new Error(`PNG: palette index ${index} out of range`);
        out[outOffset] = palette[pOffset];
        out[outOffset + 1] = palette[pOffset + 1];
        out[outOffset + 2] = palette[pOffset + 2];
        out[outOffset + 3] = transparency && index < transparency.length ? transparency[index] : 255;
      }
    }
  }

  return { width, height, data: out };
}

function writeUint32BE(target: Uint8Array, offset: number, value: number): void {
  target[offset] = (value >>> 24) & 0xff;
  target[offset + 1] = (value >>> 16) & 0xff;
  target[offset + 2] = (value >>> 8) & 0xff;
  target[offset + 3] = value & 0xff;
}

function makeChunk(type: string, data: Uint8Array): Uint8Array {
  const chunk = new Uint8Array(12 + data.length);
  writeUint32BE(chunk, 0, data.length);
  for (let i = 0; i < 4; i++) chunk[4 + i] = type.charCodeAt(i);
  chunk.set(data, 8);
  writeUint32BE(chunk, 8 + data.length, crc32(chunk.subarray(4, 8 + data.length)));
  return chunk;
}

/** Encode RGBA pixels as an 8-bit PNG file (filter type 0 per scanline). */
export function encodePng(width: number, height: number, data: Uint8ClampedArray | Uint8Array): Uint8Array {
  if (data.length !== width * height * 4) {
    throw new Error(`PNG: pixel data length ${data.length} does not match ${width}x${height} RGBA`);
  }

  const raw = new Uint8Array(height * (width * 4 + 1));
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0; // filter: none
    raw.set(data.subarray(y * width * 4, (y + 1) * width * 4), y * (width * 4 + 1) + 1);
  }

  const ihdr = new Uint8Array(13);
  writeUint32BE(ihdr, 0, width);
  writeUint32BE(ihdr, 4, height);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type: RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0; // no interlace

  const parts = [PNG_SIGNATURE, makeChunk("IHDR", ihdr), makeChunk("IDAT", deflateSync(raw)), makeChunk("IEND", new Uint8Array(0))];

  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}
