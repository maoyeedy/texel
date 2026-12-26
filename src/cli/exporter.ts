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
import { prepareData } from "../client/exporters/prepare.ts";
import { UNITY, unityMeta } from "../client/exporters/unity.ts";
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

/** Render one exporter template for a packed sheet to a string. */
export function renderExporter(exporter: IExporterDef, data: IPackedRect[], options: IPackOptions): string {
  if (exporter.type === UNITY) return unityMeta(data, options).text;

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
