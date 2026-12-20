// JPEG decoding for the headless CLI.
// Pixel decoding uses the vendored jpeg-js decoder (src/cli/vendor/), a pure
// JS implementation with no native bindings, so it works under bun compile AOT.
// jpegDimensions() parses SOF markers directly for a fast dimension-only read.

import decodeJpeg from "./vendor/jpeg-js-decoder.js";
import type { IPngImage } from "./png.ts";

export interface IJpegSize {
  width: number;
  height: number;
}

const SOF_MARKERS = new Set([
  0xc0, // baseline DCT
  0xc1, // extended sequential DCT
  0xc2, // progressive DCT
]);

/**
 * Read width/height from JPEG SOF0/SOF1/SOF2 markers without decoding pixels.
 * Throws if no supported frame header is found.
 */
export function jpegDimensions(bytes: Uint8Array): IJpegSize {
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    throw new Error("JPEG: invalid signature (missing SOI marker)");
  }

  let offset = 2;
  while (offset + 3 < bytes.length) {
    if (bytes[offset] !== 0xff) {
      offset++;
      continue;
    }

    const marker = bytes[offset + 1];
    offset += 2;

    // Standalone markers without a length field.
    if (marker === 0xd8 || marker === 0xd9 || (marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) {
      continue;
    }

    if (offset + 2 > bytes.length) break;
    const length = (bytes[offset] << 8) | bytes[offset + 1];

    if (SOF_MARKERS.has(marker)) {
      if (offset + 7 > bytes.length) break;
      const height = (bytes[offset + 3] << 8) | bytes[offset + 4];
      const width = (bytes[offset + 5] << 8) | bytes[offset + 6];
      return { width, height };
    }

    if (marker === 0xda) break; // start of scan: no SOF found before image data
    offset += length;
  }

  throw new Error("JPEG: no supported SOF marker found (unsupported encoding?)");
}

/**
 * Decode a JPEG file into width/height and RGBA pixels via the vendored
 * pure-JS jpeg-js decoder.
 */
export function decodeJpegImage(bytes: Uint8Array): IPngImage {
  const { width, height, data } = decodeJpeg(bytes, { useTArray: true, formatAsRGBA: true });
  return { width, height, data: new Uint8ClampedArray(data) };
}
