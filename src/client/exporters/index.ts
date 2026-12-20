import listJson from "./list.json";
import appInfo from "../../../package.json";
import { GET } from "../utils/ajax.ts";
import mustache from "mustache";
import wax from "@jvitela/mustache-wax";
import formatters from "./formatters.ts";
import type { IExporterDef, IExporterTemplateData, IPackedRect, IPackOptions } from "../types.ts";

wax(mustache);

mustache.Formatters = formatters;

const list = listJson as IExporterDef[];

/** Pack options augmented with computed fields for template rendering. */
interface IPreparedConfig extends IPackOptions {
  imageName: string;
  imageFile: string;
  format: string;
  scale: number;
  base64Prefix: string;
}

/**
 * Finds an exporter definition by its type name.
 * @param type - The exporter type string (e.g., "JSON (hash)").
 * @returns The exporter definition, or null if not found.
 */
function getExporterByType(type: string): IExporterDef | null {
  for (const item of list) {
    if (item.type === type) {
      return item;
    }
  }
  return null;
}

function prepareData(data: IPackedRect[], options: IPackOptions): { rects: IPackedRect[]; config: IPreparedConfig } {
  const opt = Object.assign({}, options) as IPreparedConfig;

  opt.imageName = opt.imageName || "texture";
  opt.imageFile = opt.imageFile || opt.imageName + "." + options.textureFormat!;
  opt.format = opt.format || "RGBA8888";
  opt.scale = opt.scale || 1;
  opt.base64Prefix = options.textureFormat === "png" ? "data:image/png;base64," : "data:image/jpeg;base64,";

  const ret: IPackedRect[] = [];

  for (const item of data) {
    let name = (item.originalFile || item.file)!;

    if (options.trimSpriteNames) {
      name = name.trim();
    }

    if (options.removeFileExtension) {
      const parts = name.split(".");
      if (parts.length > 1) parts.pop();
      name = parts.join(".");
    }

    if (!options.prependFolderName) {
      name = name.split("/").pop()!;
    }

    const frame = { x: item.frame.x, y: item.frame.y, w: item.frame.w, h: item.frame.h, hw: item.frame.w / 2, hh: item.frame.h / 2 };
    const spriteSourceSize = { x: item.spriteSourceSize.x, y: item.spriteSourceSize.y, w: item.spriteSourceSize.w, h: item.spriteSourceSize.h };
    const sourceSize = { w: item.sourceSize.w, h: item.sourceSize.h };

    let trimmed = item.trimmed;

    if (item.trimmed && options.trimMode === "crop") {
      trimmed = false;
      spriteSourceSize.x = 0;
      spriteSourceSize.y = 0;
      sourceSize.w = spriteSourceSize.w;
      sourceSize.h = spriteSourceSize.h;
    }

    if (opt.scale !== 1) {
      frame.x *= opt.scale;
      frame.y *= opt.scale;
      frame.w *= opt.scale;
      frame.h *= opt.scale;
      frame.hw *= opt.scale;
      frame.hh *= opt.scale;

      spriteSourceSize.x *= opt.scale;
      spriteSourceSize.y *= opt.scale;
      spriteSourceSize.w *= opt.scale;
      spriteSourceSize.h *= opt.scale;

      sourceSize.w *= opt.scale;
      sourceSize.h *= opt.scale;
    }

    ret.push({
      name: name,
      frame: frame,
      spriteSourceSize: spriteSourceSize,
      sourceSize: sourceSize,
      rotated: item.rotated,
      trimmed: trimmed,
    });
  }

  if (ret.length) {
    ret[0].first = true;
    ret[ret.length - 1].last = true;
  }

  return { rects: ret, config: opt };
}

/**
 * Renders packed rect data through an exporter's Mustache template.
 * Templates are fetched on first use and cached on the exporter definition.
 * @param exporter - The exporter definition (from the list).,
 * @param data - Positioned rectangles from the packing pipeline.
 * @param options - Packing options for template configuration.
 * @returns The rendered output string.
 */
function startExporter(exporter: IExporterDef, data: IPackedRect[], options: IPackOptions): Promise<string> {
  return new Promise((resolve, reject) => {
    const { rects, config } = prepareData(data, options);
    const renderOptions: IExporterTemplateData = {
      rects: rects,
      config: config,
      appInfo: appInfo as unknown as IExporterTemplateData["appInfo"],
    };

    if (exporter.content) {
      finishExporter(exporter, renderOptions, resolve, reject);
      return;
    }

    GET(
      "static/exporters/" + exporter.template,
      null,
      (template: string) => {
        exporter.content = template;
        finishExporter(exporter, renderOptions, resolve, reject);
      },
      () => reject(exporter.template + " not found"),
    );
  });
}

function finishExporter(exporter: IExporterDef, renderOptions: IExporterTemplateData, resolve: (value: string | PromiseLike<string>) => void, reject: (reason?: unknown) => void): void {
  try {
    const ret = mustache.render(exporter.content!, renderOptions);
    resolve(ret);
  } catch (e) {
    reject((e as Error).message);
  }
}

export { getExporterByType, startExporter };
export default list;
