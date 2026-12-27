// The "Unity" format: Unity's own .meta beside the PNG, so that Unity slices the sheet with no plugin.
// The ids and the GUID come from names. References in users' projects hold them, so their derivation must never change.

import { prepareData, spriteName } from "./prepare.ts";
import type { IPackedRect, IPackOptions } from "../types.ts";

export const UNITY = "Unity";

export const FILTER_MODES = ["Bilinear", "Point"] as const;

/** The .meta that is at the destination, and the size of the PNG beside it. */
export interface IOldSheet {
  meta: string;
  png?: { width: number; height: number };
}

/** The old sheet from its files' bytes: the .meta that an export is about to replace, and the PNG beside it if there is one. */
export function readOldSheet(imageFile: string, metaBytes: Uint8Array, image?: Uint8Array): IOldSheet {
  let meta: string;
  try {
    meta = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(metaBytes);
  } catch (err) {
    throw new Error(`Can't read ${imageFile}.meta: it is damaged. Restore it, or delete it to get a new one.`, { cause: err });
  }

  // Width and height stand at bytes 16 and 20 of a PNG, after the tag "IHDR".
  const header = image && image.length >= 24 ? new DataView(image.buffer, image.byteOffset, 24) : undefined;
  const png = header?.getUint32(12) === 0x49484452 ? { width: header.getUint32(16), height: header.getUint32(20) } : undefined;
  return { meta, png };
}

interface ISheet {
  width: number;
  height: number;
  sprites: IPackedRect[];
}

const MASK = (1n << 64n) - 1n;
const P1 = 11400714785074694791n;
const P2 = 14029467366897019727n;
const P3 = 1609587929392839161n;
const P4 = 9650029242287828579n;
const P5 = 2870177450012600261n;

const mul = (a: bigint, b: bigint): bigint => (a * b) & MASK;
const rotl = (v: bigint, n: bigint): bigint => ((v << n) | (v >> (64n - n))) & MASK;
const round = (acc: bigint, lane: bigint): bigint => mul(rotl((acc + mul(lane, P2)) & MASK, 31n), P1);

/** XXH64 with seed 0, in BigInt: a page has no built-in one. */
export function xxh64(bytes: Uint8Array): bigint {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let at = 0;
  let hash = P5;
  if (bytes.length >= 32) {
    const acc: [bigint, bigint, bigint, bigint] = [(P1 + P2) & MASK, P2, 0n, (MASK + 1n - P1) & MASK];
    for (; at + 32 <= bytes.length; at += 32) for (let i = 0; i < 4; i++) acc[i] = round(acc[i], view.getBigUint64(at + i * 8, true));
    hash = (rotl(acc[0], 1n) + rotl(acc[1], 7n) + rotl(acc[2], 12n) + rotl(acc[3], 18n)) & MASK;
    for (const a of acc) hash = (mul(hash ^ round(0n, a), P1) + P4) & MASK;
  }
  hash = (hash + BigInt(bytes.length)) & MASK;
  for (; at + 8 <= bytes.length; at += 8) hash = (mul(rotl(hash ^ round(0n, view.getBigUint64(at, true)), 27n), P1) + P4) & MASK;
  for (; at + 4 <= bytes.length; at += 4) hash = (mul(rotl(hash ^ mul(BigInt(view.getUint32(at, true)), P1), 23n), P2) + P3) & MASK;
  for (; at < bytes.length; at++) hash = mul(rotl(hash ^ mul(BigInt(bytes[at]), P5), 11n), P1);
  hash = mul(hash ^ (hash >> 33n), P2);
  hash = mul(hash ^ (hash >> 29n), P3);
  return hash ^ (hash >> 32n);
}

const hashText = (text: string): bigint => xxh64(new TextEncoder().encode(text));

/** The file ID that Unity itself gives a sprite of this name when its .meta names none. */
export function internalId(name: string): bigint {
  return BigInt.asIntN(64, hashText(`Type:Sprite->${name}0`));
}

/** The sprite GUID Unity derives from a file ID: its 8 bytes, low nibble first, then a fixed tail. */
export function spriteId(id: bigint): string {
  let hex = "";
  for (let i = 0n, v = BigInt.asUintN(64, id); i < 16n; i++) hex += ((v >> (i * 4n)) & 15n).toString(16);
  return `${hex}0800000000000000`;
}

/** The file GUID of a sheet without a .meta; `sheet` is the image's name without its extension. */
export function sheetGuid(sheet: string): string {
  const half = (end: string): string =>
    hashText(`Texel:Sheet->${composed(sheet)}${end}`)
      .toString(16)
      .padStart(16, "0");
  return half("0") + half("1");
}

/** A double-quoted YAML string in ASCII. */
export function quote(text: string): string {
  let out = "";
  for (const char of text) {
    const code = char.codePointAt(0)!;
    if (char === '"' || char === "\\") out += `\\${char}`;
    else if (code >= 32 && code < 127) out += char;
    else {
      const hex = code.toString(16).toUpperCase();
      out += code > 0xffff ? `\\U${hex.padStart(8, "0")}` : `\\u${hex.padStart(4, "0")}`;
    }
  }
  return `"${out}"`;
}

/** The same file name arrives composed or decomposed, depending on the system: one form, so that its id stays. */
const composed = (name: string): string => name.normalize("NFC");

/** Why the sprites cannot be told apart in Unity, and what would do it. Null when all names differ. */
export function nameClash(rects: IPackedRect[], options: IPackOptions): { message: string; folders: boolean; extensions: boolean } | null {
  /** The files behind each name that more than one of them gets. */
  const repeated = (changes: IPackOptions): string[][] => {
    const byName = new Map<string, string[]>();
    for (const rect of rects) {
      const file = (rect.originalFile || rect.file)!;
      const name = composed(spriteName(file, { ...options, ...changes }));
      byName.set(name, [...(byName.get(name) ?? []), file]);
    }
    return [...byName.values()].filter((files) => files.length > 1);
  };

  const clashes = repeated({});
  if (!clashes.length) return null;

  const groups = clashes.map((files) => files.sort()).map((files) => `${files.slice(0, -1).join(", ")} and ${files.at(-1)}`);
  const shown = groups.sort().slice(0, 3);
  if (groups.length > 3) shown.push(`and ${groups.length - 3} more`);
  return {
    message: `Can't export, equal sprite names: ${shown.join("; ")}.`,
    folders: !options.prependFolderName && !repeated({ prependFolderName: true }).length,
    extensions: !!options.removeFileExtension && !repeated({ removeFileExtension: false }).length,
  };
}

/** A scaled sheet has whole pixels but its frames may not, and Unity drops a sprite that ends past the texture: cut it there. */
function cut(sprite: IPackedRect, sheet: ISheet): { w: number; h: number } {
  const w = Math.min(sprite.frame.w, sheet.width - sprite.frame.x);
  const h = Math.min(sprite.frame.h, sheet.height - sprite.frame.y);
  if (w <= 0 || h <= 0) throw new Error(`Can't export: ${sprite.name} is smaller than a pixel at this scale. Raise Export Scale.`);
  return { w, h };
}

const number = (value: number): string => String(Number(value.toFixed(7)));

/** The "sprites:" list and the name table, indented as in the file. */
function tables(sheet: ISheet): { sprites: string; names: string } {
  const used = new Set<bigint>();
  let sprites = "";
  let names = "";

  for (const sprite of sheet.sprites) {
    const id = internalId(sprite.name);
    // 0 is "no object" in a Unity reference, and Unity replaces a repeated id with one that does not last.
    if (id === 0n || used.has(id)) throw new Error(`Can't export: the sprite name ${sprite.name} gives an id that Unity can't use. Rename it.`);
    used.add(id);

    const { frame, sourceSize, spriteSourceSize: trim } = sprite;
    const { w, h } = cut(sprite, sheet);
    // Rects and pivots count from the bottom left. The pivot is the middle of the untrimmed sprite, as a fraction of the frame.
    const x = (sourceSize.w / 2 - trim.x) / w;
    const y = (sourceSize.h / 2 - (sourceSize.h - trim.y - h)) / h;

    sprites += `    - serializedVersion: 2
      name: ${quote(sprite.name)}
      rect:
        serializedVersion: 2
        x: ${number(frame.x)}
        y: ${number(sheet.height - frame.y - h)}
        width: ${number(w)}
        height: ${number(h)}
      alignment: 9
      pivot: {x: ${number(x)}, y: ${number(y)}}
      border: {x: 0, y: 0, z: 0, w: 0}
      spriteID: ${spriteId(id)}
      internalID: ${id}
`;
    names += `      ${quote(sprite.name)}: ${id}\n`;
  }

  return { sprites: `    sprites:\n${sprites}`, names: `    nameFileIdTable:\n${names}` };
}

/** The smallest of Unity's sizes that does not shrink the sheet; Unity's default of 2048 at least. */
function maxTextureSize(sheet: { width: number; height: number }): number {
  let size = 2048;
  while (size < Math.max(sheet.width, sheet.height)) size *= 2;
  return size;
}

function wholeFile(sheet: ISheet, guid: string, pixelsPerUnit: number, filterMode: string): string {
  const { sprites, names } = tables(sheet);
  return `fileFormatVersion: 2
guid: ${guid}
TextureImporter:
  serializedVersion: 13
  mipmaps:
    enableMipMap: 0
  textureSettings:
    serializedVersion: 2
    filterMode: ${filterMode === "Point" ? 0 : 1}
    wrapU: 1
    wrapV: 1
    wrapW: 1
  spriteMode: 2
  spritePixelsToUnits: ${number(pixelsPerUnit)}
  alphaIsTransparency: 1
  textureType: 8
  platformSettings:
  - serializedVersion: 3
    buildTarget: DefaultTexturePlatform
    maxTextureSize: ${maxTextureSize(sheet)}
    textureFormat: -1
    textureCompression: 1
  spriteSheet:
    serializedVersion: 2
${sprites}${names}`;
}

/** Replaces a key and everything below it, if it is there; list rows may sit at the indent of their key. */
function replaceBlock(lines: string[], key: string, block: string): boolean {
  const start = lines.findIndex((line) => line.startsWith(key));
  if (start < 0) return false;

  const below = new RegExp(`^ {0,${key.length - key.trimStart().length}}[^\\s-]`);
  let end = start + 1;
  while (end < lines.length && !below.test(lines[end])) end++;
  while (end > start + 1 && !lines[end - 1].trim()) end--;

  const eol = lines[start].endsWith("\r\n") ? "\r\n" : "\n";
  let text = block.replace(/\n$/, "").replaceAll("\n", eol);
  if (lines[end - 1].endsWith("\n")) text += eol;
  lines.splice(start, end - start, text);
  return true;
}

/**
 * Puts the new sprites into a sliced sprite sheet's .meta and leaves every other byte: the GUID and the user's import
 * settings. Another .meta keeps its GUID only. A file that cannot be understood is an error, never a guess.
 */
function updateFile(sheet: ISheet, old: IOldSheet, file: string, pixelsPerUnit: number, filterMode: string): { text: string; kept: boolean } {
  const refuse = () => new Error(`Can't read ${file}: it is damaged or has no guid line. Restore it, or delete it to get a new one.`);
  const meta = old.meta;
  const guids = [...meta.matchAll(/^guid: ([0-9a-fA-F]{32})[ \t]*\r?$/gm)];
  if (!/^\ufeff?fileFormatVersion: 2\r?\n/.test(meta) || guids.length !== 1 || /^(<{7}|>{7})|\0/m.test(meta)) throw refuse();

  const rewrite = () => ({ text: wholeFile(sheet, guids[0][1], pixelsPerUnit, filterMode), kept: false });
  if (!/^TextureImporter:\r?$/m.test(meta)) return rewrite();

  const spriteMode = /^ {2}spriteMode: (\d+)\r?$/m.exec(meta)?.[1];
  const textureType = /^ {2}textureType: (\d+)\r?$/m.exec(meta)?.[1];
  if (spriteMode === undefined || textureType === undefined) throw refuse();
  if (spriteMode !== "2" || textureType !== "8") return rewrite();

  // The max size grows only if it held the old PNG whole: a smaller one is the user's wish.
  const raised = meta.replace(/(buildTarget: DefaultTexturePlatform\r?\n {4}maxTextureSize: )(\d+)/, (all, key: string, cap: string) =>
    old.png && Math.max(old.png.width, old.png.height) <= Number(cap) && Math.max(sheet.width, sheet.height) > Number(cap) ? key + maxTextureSize(sheet) : all,
  );

  const lines = raised.split(/(?<=\n)/);
  const { sprites, names } = tables(sheet);
  if (!replaceBlock(lines, "    sprites:", sprites) || !replaceBlock(lines, "    nameFileIdTable:", names)) throw refuse();
  replaceBlock(lines, "  internalIDToNameTable:", "  internalIDToNameTable: []");
  return { text: lines.join(""), kept: true };
}

/** The .meta of one sheet. `kept` says that the import settings are those of the old file. */
export function unityMeta(data: IPackedRect[], options: IPackOptions, old?: IOldSheet): { text: string; kept: boolean } {
  const { rects, config } = prepareData(data, options);
  const sheet: ISheet = { width: config.imageWidth as number, height: config.imageHeight as number, sprites: rects.map((rect) => ({ ...rect, name: composed(rect.name) })) };
  const pixelsPerUnit = (config.pixelsPerUnit ?? 100) * config.scale;
  const filterMode = config.filterMode ?? "Bilinear";

  if (old) return updateFile(sheet, old, `${config.imageFile}.meta`, pixelsPerUnit, filterMode);
  return { text: wholeFile(sheet, sheetGuid(config.imageName), pixelsPerUnit, filterMode), kept: false };
}
