// CLI entry point, for the npm package texel-cli (Node) and for bun compile.
// Packs images from a directory into sprite sheets headlessly:
// PNG/JPEG decoding via pure-TS decoders (node:zlib + vendored jpeg-js),
// packing via the client PackProcessor/packers, sheet rendering through a
// minimal canvas shim (src/cli/canvas.ts) and data export via the client
// mustache templates embedded at build time (src/cli/exporter.ts).
//
// Usage: texel <input-dir> <output-dir> [options]

import { readdir, mkdir, open, readFile, writeFile } from "node:fs/promises";
import { extname, join, resolve as resolvePath } from "node:path";

import appInfo from "../../package.json";

import PackProcessor from "../client/PackProcessor.ts";
import type { IPackError } from "../client/PackProcessor.ts";
import TextureRenderer from "../client/utils/TextureRenderer.ts";
import { MAX_SIDE, sizeLimit } from "../client/maxSize.ts";
import { FILTER_MODES, UNITY, nameClash, unityMeta, type IOldSheet } from "../client/exporters/unity.ts";
import { getPackerByType } from "../client/packers/index.ts";
import type { IImageMap, IPackOptions, IPackResult } from "../client/types.ts";

import { CliCanvas, installDomShim } from "./canvas.ts";
import { decodePng, encodePng } from "./png.ts";
import { decodeJpegImage, jpegDimensions } from "./jpeg.ts";
import { getExporterByType, listExporters, renderExporter } from "./exporter.ts";

interface CliOptions {
  input: string;
  output: string;
  width: number;
  height: number;
  padding: number;
  extrude: number;
  scale: number;
  alphaThreshold: number;
  exporter: string;
  format: string;
  textureName: string;
  packer: string;
  packerMethod: string;
  allowTrim: boolean;
  /** Unset: on where the format can say it, with no note where it can't. */
  allowRotation?: boolean;
  powerOfTwo: boolean;
  fixedSize: boolean;
  detectIdentical: boolean;
  base64Export: boolean;
  /** Unset: off, except for the Unity format. */
  removeFileExtension?: boolean;
  pixelsPerUnit: number;
  filterMode: string;
  listExporters: boolean;
  help: boolean;
  version: boolean;
}

const IMAGE_EXTENSIONS = new Set([".png", ".jpg", ".jpeg"]);

function printUsage(): void {
  console.log("Usage: texel <input-dir> <output-dir> [options]");
  console.log("");
  console.log("Packs PNG/JPEG images from <input-dir> into sprite sheet(s) in <output-dir>.");
  console.log("");
  console.log("Options:");
  console.log("  -w, --width <px>          Max sheet width (default: 2048; 0 = no limit; up to 16384)");
  console.log("      --height <px>         Max sheet height (default: 2048; 0 = no limit; up to 16384)");
  console.log("  -p, --padding <px>        Padding between sprites (default: 0)");
  console.log("  -e, --extrude <px>        Extrude pixels (default: 0)");
  console.log('  -x, --exporter <type>     Exporter type (default: "Unity")');
  console.log("  -f, --format <fmt>        Texture format: png (default: png)");
  console.log("  -n, --name <name>         Texture base name (default: texture)");
  console.log("      --scale <factor>      Scale the output sheets (default: 1)");
  console.log("      --packer <type>       Packer: MaxRectsBin, MaxRectsPacker, OptimalPacker (default: MaxRectsBin)");
  console.log("      --packer-method <id>  Packer method (default: first of the packer)");
  console.log("      --trim / --no-trim    Trim transparent borders (default: on)");
  console.log("      --rotate / --no-rotate  Allow 90-degree rotation (default: on; Unity has none)");
  console.log("      --alpha-threshold <0-255>  Alpha threshold for trimming (default: 0)");
  console.log("      --pot                 Power-of-two sheet size; the max size rounds down (1500 -> 1024)");
  console.log("      --fixed-size          Keep the bin size as the sheet size (default: tight fit)");
  console.log("      --no-identical        Disable identical sprite detection (default: on)");
  console.log("      --base64              Embed the sheet as base64 in the data file");
  console.log("      --strip-extensions    Remove file extensions from sprite names (default for Unity)");
  console.log("      --keep-extensions     Keep file extensions in sprite names");
  console.log("      --pixels-per-unit <n> Unity: sprite pixels in one unit, at scale 1 (default: 100)");
  console.log("      --filter-mode <mode>  Unity: Bilinear or Point (default: Bilinear)");
  console.log("");
  console.log("Unity writes <name>.png.meta. One that is already there for a sliced sprite sheet keeps its GUID and");
  console.log("import settings, so the two options above don't change it.");
  console.log("The GUID of a new one comes from the texture name, so give each sheet in a Unity project its own --name.");
  console.log("      --list-exporters      List available exporter types");
  console.log("  -v, --version             Show the version");
  console.log("  -h, --help                Show this help");
  console.log("");
  console.log("Long options also accept --option=value syntax.");
}

/** Read the value of an option that takes one (supports --opt=value pre-split). */
function takeValue(flat: string[], index: number, name: string): { value: string; nextIndex: number } {
  const value = flat[index + 1];
  if (value === undefined) throw new Error(`Missing value for ${name}`);
  return { value, nextIndex: index + 1 };
}

function parseArgs(args: string[]): CliOptions {
  const opts: CliOptions = {
    input: ".",
    output: "./out",
    width: 2048,
    height: 2048,
    padding: 0,
    extrude: 0,
    scale: 1,
    alphaThreshold: 0,
    exporter: UNITY,
    format: "png",
    textureName: "texture",
    packer: "MaxRectsBin",
    packerMethod: "",
    allowTrim: true,
    powerOfTwo: false,
    fixedSize: false,
    detectIdentical: true,
    base64Export: false,
    pixelsPerUnit: 100,
    filterMode: "Bilinear",
    listExporters: false,
    help: false,
    version: false,
  };

  // Split --opt=value into two entries so the loop below stays simple.
  const flat: string[] = [];
  for (const arg of args) {
    const eq = arg.indexOf("=");
    if (arg.startsWith("--") && eq > 0) {
      flat.push(arg.slice(0, eq), arg.slice(eq + 1));
    } else {
      flat.push(arg);
    }
  }

  const positionals: string[] = [];

  for (let i = 0; i < flat.length; i++) {
    const arg = flat[i];

    const readNumber = (): number => {
      const r = takeValue(flat, i, arg);
      i = r.nextIndex;
      const value = parseFloat(r.value);
      if (Number.isNaN(value)) throw new Error(`Invalid number for ${arg}: ${r.value}`);
      return value;
    };

    const readString = (): string => {
      const r = takeValue(flat, i, arg);
      i = r.nextIndex;
      return r.value;
    };

    switch (arg) {
      case "-h":
        // It was the sheet height in 2.0.0: an old script must fail, not print help and exit 0.
        if (/^\d/.test(flat[i + 1] ?? "")) throw new Error(`-h shows the help. For the sheet height use --height ${flat[i + 1]}.`);
        opts.help = true;
        break;
      case "--help":
        opts.help = true;
        break;
      case "-v":
      case "--version":
        opts.version = true;
        break;
      case "-w":
      case "--width":
        opts.width = readNumber();
        break;
      case "--height":
        opts.height = readNumber();
        break;
      case "-p":
      case "--padding":
        opts.padding = readNumber();
        break;
      case "-e":
      case "--extrude":
        opts.extrude = readNumber();
        break;
      case "--scale":
        opts.scale = readNumber();
        break;
      case "--alpha-threshold":
        opts.alphaThreshold = readNumber();
        break;
      case "-x":
      case "--exporter":
        opts.exporter = readString();
        break;
      case "-f":
      case "--format":
        opts.format = readString();
        break;
      case "-n":
      case "--name":
        opts.textureName = readString();
        break;
      case "--packer":
        opts.packer = readString();
        break;
      case "--packer-method":
        opts.packerMethod = readString();
        break;
      case "--trim":
        opts.allowTrim = true;
        break;
      case "--no-trim":
        opts.allowTrim = false;
        break;
      case "--rotate":
        opts.allowRotation = true;
        break;
      case "--no-rotate":
        opts.allowRotation = false;
        break;
      case "--pot":
        opts.powerOfTwo = true;
        break;
      case "--fixed-size":
        opts.fixedSize = true;
        break;
      case "--base64":
        opts.base64Export = true;
        break;
      case "--strip-extensions":
        opts.removeFileExtension = true;
        break;
      case "--keep-extensions":
        opts.removeFileExtension = false;
        break;
      case "--pixels-per-unit": {
        const text = readString();
        const value = Number(text);
        if (!(value > 0 && Number.isFinite(value))) throw new Error(`Invalid number for ${arg}: ${text}. It takes a number above 0.`);
        opts.pixelsPerUnit = value;
        break;
      }
      case "--filter-mode": {
        const text = readString();
        const mode = FILTER_MODES.find((item) => item.toLowerCase() === text.toLowerCase());
        if (!mode) throw new Error(`Invalid ${arg}: ${text}. It takes ${FILTER_MODES.join(" or ")}.`);
        opts.filterMode = mode;
        break;
      }
      case "--no-identical":
        opts.detectIdentical = false;
        break;
      case "--list-exporters":
        opts.listExporters = true;
        break;
      default:
        if (arg.startsWith("-")) throw new Error(`Unknown option ${arg}`);
        positionals.push(arg);
    }
  }

  if (positionals.length > 2) throw new Error(`Unexpected argument: ${positionals[2]}`);
  if (positionals[0] !== undefined) opts.input = positionals[0];
  if (positionals[1] !== undefined) opts.output = positionals[1];

  return opts;
}

async function loadImages(inputDir: string): Promise<IImageMap> {
  let entries;
  try {
    entries = await readdir(inputDir, { withFileTypes: true });
  } catch {
    throw new Error(`Cannot read input directory: ${inputDir}`);
  }

  const files = entries.filter((entry) => entry.isFile() && IMAGE_EXTENSIONS.has(extname(entry.name).toLowerCase()));

  if (files.length === 0) {
    throw new Error(`No PNG/JPEG images found in ${inputDir}`);
  }

  const images = {} as IImageMap;
  const mutable = images as unknown as Record<string, unknown>;

  for (const entry of files) {
    const bytes = new Uint8Array(await readFile(join(inputDir, entry.name)));
    const ext = extname(entry.name).toLowerCase();

    let decoded: { width: number; height: number; data: Uint8ClampedArray };
    try {
      if (ext === ".png") {
        decoded = decodePng(bytes);
      } else {
        jpegDimensions(bytes); // fast validation with a clear error message
        decoded = decodeJpegImage(bytes);
      }
    } catch (err) {
      throw new Error(`Failed to decode ${entry.name}: ${(err as Error).message}`, { cause: err });
    }

    mutable[entry.name] = {
      width: decoded.width,
      height: decoded.height,
      data: decoded.data,
      _base64: Buffer.from(bytes).toString("base64"),
    };

    console.log(`  ${entry.name}: ${decoded.width}x${decoded.height}`);
  }

  return images;
}

/** A file at the destination, or undefined when there is none. */
async function readIfThere(path: string): Promise<Buffer | undefined> {
  try {
    return await readFile(path);
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw err;
  }
}

/** The .meta that an export is about to replace, and the size of its PNG: both are read before anything is written. */
async function readOldSheet(dir: string, imageFile: string): Promise<IOldSheet | undefined> {
  const bytes = await readIfThere(join(dir, `${imageFile}.meta`));
  if (!bytes) return undefined;

  let meta: string;
  try {
    meta = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes);
  } catch (err) {
    throw new Error(`Can't read ${imageFile}.meta: it is damaged. Restore it, or delete it to get a new one.`, { cause: err });
  }

  // Width and height stand at bytes 16 and 20 of a PNG.
  const image = await readIfThere(join(dir, imageFile));
  const png = image && image.length >= 24 && image.toString("latin1", 12, 16) === "IHDR" ? { width: image.readUInt32BE(16), height: image.readUInt32BE(20) } : undefined;
  return { meta, png };
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);

  let opts: CliOptions;
  try {
    opts = parseArgs(args);
  } catch (err) {
    console.error((err as Error).message);
    console.error("Run with --help for usage.");
    process.exit(1);
  }

  if (opts.help || args.length === 0) {
    printUsage();
    process.exit(0);
  }

  if (opts.version) {
    console.log(appInfo.version);
    process.exit(0);
  }

  if (opts.listExporters) {
    for (const exporter of listExporters()) {
      if (exporter.type === "custom") continue;
      console.log(`${exporter.type} (${exporter.fileExt})`);
    }
    process.exit(0);
  }

  if ([opts.width, opts.height].some((side) => side < 0 || side > MAX_SIDE)) {
    console.error(`--width and --height take 0 to ${MAX_SIDE}.`);
    process.exit(1);
  }

  if (opts.format !== "png") {
    console.error(`Unsupported texture format "${opts.format}". The CLI currently writes PNG only.`);
    process.exit(1);
  }

  const exporter = getExporterByType(opts.exporter);
  if (!exporter || exporter.type === "custom") {
    const available = listExporters()
      .filter((item) => item.type !== "custom")
      .map((item) => item.type)
      .join(", ");
    console.error(`Unknown exporter "${opts.exporter}". Available: ${available}`);
    process.exit(1);
  }

  const packerClass = getPackerByType(opts.packer);
  if (!packerClass) {
    console.error(`Unknown packer "${opts.packer}". Available: MaxRectsBin, MaxRectsPacker, OptimalPacker`);
    process.exit(1);
  }
  const packerMethods = Object.keys(packerClass.methods);
  const packerMethod = opts.packerMethod || packerMethods[0];
  if (!packerMethods.includes(packerMethod)) {
    console.error(`Unknown packer method "${packerMethod}". Available for ${packerClass.type}: ${packerMethods.join(", ")}`);
    process.exit(1);
  }

  // Respect the exporter's trim/rotation capabilities.
  let allowTrim = opts.allowTrim;
  let allowRotation = opts.allowRotation ?? true;
  if (allowTrim && !exporter.allowTrim) {
    console.log(`Note: exporter "${exporter.type}" does not support trimming; trimming disabled.`);
    allowTrim = false;
  }
  if (allowRotation && !exporter.allowRotation) {
    if (opts.allowRotation) console.log(`Note: exporter "${exporter.type}" does not support rotation; rotation disabled.`);
    allowRotation = false;
  }

  console.log(`Input:  ${opts.input}`);
  console.log(`Output: ${opts.output}`);
  const binWidth = sizeLimit(opts.width, opts.powerOfTwo);
  const binHeight = sizeLimit(opts.height, opts.powerOfTwo);
  console.log(`Sheet:  bin ${binWidth}x${binHeight}, exporter "${exporter.type}"`);

  let images: IImageMap;
  try {
    images = await loadImages(opts.input);
  } catch (err) {
    console.error((err as Error).message);
    process.exit(1);
  }

  // The client packing code (Trimmer, TextureRenderer) expects browser canvas
  // globals; install the minimal shim before packing.
  installDomShim();

  const packOptions: IPackOptions = {
    width: opts.width,
    height: opts.height,
    padding: opts.padding,
    extrude: opts.extrude,
    scale: opts.scale,
    powerOfTwo: opts.powerOfTwo,
    fixedSize: opts.fixedSize,
    allowRotation: allowRotation,
    allowTrim: allowTrim,
    detectIdentical: opts.detectIdentical,
    alphaThreshold: opts.alphaThreshold,
    trimMode: "trim",
    packer: packerClass,
    packerMethod: packerMethod,
    exporter: exporter,
    textureName: opts.textureName,
    textureFormat: "png",
    removeFileExtension: opts.removeFileExtension ?? exporter.type === UNITY,
    pixelsPerUnit: opts.pixelsPerUnit,
    filterMode: opts.filterMode,
    prependFolderName: false,
    base64Export: opts.base64Export,
  };

  // Bun on Windows fails a recursive mkdir of an existing "../" path with EEXIST.
  const outputDir = resolvePath(opts.output);
  await mkdir(outputDir, { recursive: true });

  let result: IPackResult;
  try {
    result = await new Promise<IPackResult>((resolve, reject) => {
      PackProcessor.pack(images, packOptions, resolve, (err: IPackError) => reject(new Error(err.description)));
    });
  } catch (err) {
    console.error(`Packing failed: ${(err as Error).message}`);
    process.exit(1);
  }

  const sheets = result.length;

  const unity = exporter.type === UNITY;
  const clash = unity ? nameClash(result.flat(), packOptions) : null;
  if (clash) {
    console.error(`Export failed: ${clash.message} ${clash.extensions ? "Pass --keep-extensions, or rename the files." : "Rename the files."}`);
    process.exit(1);
  }

  // Everything renders before anything is written, so a failed run leaves no files behind.
  const files: { name: string; content: Uint8Array | string; note: string }[] = [];

  for (let ix = 0; ix < sheets; ix++) {
    const sheet = result[ix];
    const fName = opts.textureName + (sheets > 1 ? `-${ix}` : "");

    const renderer = new TextureRenderer(sheet, packOptions);
    const buffer = renderer.scale(opts.scale) as unknown as CliCanvas;

    const png = encodePng(buffer.width, buffer.height, buffer.data);
    const imageFile = `${fName}.png`;
    const exportOptions: IPackOptions = {
      ...packOptions,
      imageName: fName,
      imageFile: imageFile,
      imageData: opts.base64Export ? Buffer.from(png).toString("base64") : "",
      format: "RGBA8888",
      textureFormat: "png",
      imageWidth: buffer.width,
      imageHeight: buffer.height,
    };

    let content: string;
    let note = "";
    try {
      if (unity) {
        const meta = unityMeta(sheet, exportOptions, await readOldSheet(outputDir, imageFile));
        content = meta.text;
        if (meta.kept) note = " (import settings kept)";
      } else content = renderExporter(exporter, sheet, exportOptions);
    } catch (err) {
      console.error(`Export failed: ${(err as Error).message}`);
      process.exit(1);
    }

    files.push({ name: imageFile, content: png, note: ` (${buffer.width}x${buffer.height})` });
    files.push({ name: unity ? `${imageFile}.meta` : `${fName}.${exporter.fileExt}`, content, note });
  }

  // Every file that is there is tried before any is written: a locked one must not leave a new PNG beside old data.
  for (const file of files) {
    try {
      await (await open(join(outputDir, file.name), "r+")).close();
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") continue;
      console.error(`Can't write ${file.name}, nothing was written: ${(err as Error).message}`);
      process.exit(1);
    }
  }

  for (const file of files) {
    try {
      await writeFile(join(outputDir, file.name), file.content);
    } catch (err) {
      console.error(`Can't write ${file.name}, the export is incomplete: ${(err as Error).message}`);
      process.exit(1);
    }
    console.log(`Wrote ${file.name}${file.note}`);
  }

  console.log(`Done: ${sheets} sheet(s) from ${Object.keys(images).length} image(s) -> ${opts.output}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
