// Headless exporter runner for the CLI.
// Reuses the client exporter list, mustache templates (embedded as text imports
// so they survive bun compile AOT) and template formatters, but loads templates
// from the embedded map instead of the browser GET() helper.

import listJson from "../client/exporters/list.json";
import appInfo from "../../package.json";
import mustache from "mustache";
import wax from "@jvitela/mustache-wax";
import formatters from "../client/exporters/formatters.ts";
import { FORMAT_LABELS } from "../client/exporters/labels.ts";
import type { IExporterDef, IExporterTemplateData, IPackedRect, IPackOptions } from "../client/types.ts";

import Cocos2d from "../client/resources/static/exporters/Cocos2d.mst" with { type: "text" };
import Css from "../client/resources/static/exporters/Css.mst" with { type: "text" };
import Egret2D from "../client/resources/static/exporters/Egret2D.mst" with { type: "text" };
import GodotAtlas from "../client/resources/static/exporters/GodotAtlas.mst" with { type: "text" };
import GodotTileset from "../client/resources/static/exporters/GodotTileset.mst" with { type: "text" };
import JsonArray from "../client/resources/static/exporters/JsonArray.mst" with { type: "text" };
import JsonHash from "../client/resources/static/exporters/JsonHash.mst" with { type: "text" };
import OldCss from "../client/resources/static/exporters/OldCss.mst" with { type: "text" };
import Phaser3 from "../client/resources/static/exporters/Phaser3.mst" with { type: "text" };
import Spine from "../client/resources/static/exporters/Spine.mst" with { type: "text" };
import Starling from "../client/resources/static/exporters/Starling.mst" with { type: "text" };
import UIKit from "../client/resources/static/exporters/UIKit.mst" with { type: "text" };
import Unity3D from "../client/resources/static/exporters/Unity3D.mst" with { type: "text" };
import Unreal from "../client/resources/static/exporters/Unreal.mst" with { type: "text" };
import XML from "../client/resources/static/exporters/XML.mst" with { type: "text" };

wax(mustache);
mustache.Formatters = formatters;

const list = listJson as IExporterDef[];

const templates: Record<string, string> = {
  "Cocos2d.mst": Cocos2d,
  "Css.mst": Css,
  "Egret2D.mst": Egret2D,
  "GodotAtlas.mst": GodotAtlas,
  "GodotTileset.mst": GodotTileset,
  "JsonArray.mst": JsonArray,
  "JsonHash.mst": JsonHash,
  "OldCss.mst": OldCss,
  "Phaser3.mst": Phaser3,
  "Spine.mst": Spine,
  "Starling.mst": Starling,
  "UIKit.mst": UIKit,
  "Unity3D.mst": Unity3D,
  "Unreal.mst": Unreal,
  "XML.mst": XML,
};

export function getExporterByType(type: string): IExporterDef | null {
  for (const item of list) {
    if (item.type === type || FORMAT_LABELS[item.type] === type) {
      return item;
    }
  }
  return null;
}

export function listExporters(): IExporterDef[] {
  return list;
}

interface IPreparedConfig extends IPackOptions {
  imageName: string;
  imageFile: string;
  format: string;
  scale: number;
  base64Prefix: string;
}

// Mirrors prepareData() in src/client/exporters/index.ts.
function prepareData(data: IPackedRect[], options: IPackOptions): { rects: IPackedRect[]; config: IPreparedConfig } {
  const opt = Object.assign({}, options) as IPreparedConfig;

  opt.imageName = opt.imageName || "texture";
  opt.imageFile = opt.imageFile || opt.imageName + "." + options.textureFormat;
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

/** Render one exporter template for a packed sheet to a string. */
export function renderExporter(exporter: IExporterDef, data: IPackedRect[], options: IPackOptions): string {
  const template = templates[exporter.template];
  if (template === undefined) {
    throw new Error(`Exporter template ${exporter.template || "(custom)"} is not available in the CLI`);
  }

  const { rects, config } = prepareData(data, options);
  const renderOptions: IExporterTemplateData = {
    rects: rects,
    config: config,
    appInfo: appInfo,
  };

  return mustache.render(template, renderOptions);
}
