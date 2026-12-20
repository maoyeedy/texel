// Type declarations for the vendored jpeg-js decoder (jpeg-js-decoder.js).
// Only the decode() surface used by the CLI is declared.

export interface IJpegDecodedImage {
  width: number;
  height: number;
  data: Uint8Array;
  comments?: string[];
}

export interface IJpegDecodeOptions {
  useTArray?: boolean;
  colorTransform?: boolean;
  formatAsRGBA?: boolean;
  tolerantDecoding?: boolean;
  maxResolutionInMP?: number;
  maxMemoryUsageInMB?: number;
}

export default function decode(jpegData: Uint8Array | ArrayLike<number>, opts?: IJpegDecodeOptions): IJpegDecodedImage;
