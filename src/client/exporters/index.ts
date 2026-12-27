import listJson from "./list.json";
import appInfo from "../../../package.json";
import { GET } from "../utils/ajax.ts";
import formatters from "./formatters.ts";
import { prepareData } from "./prepare.ts";
import { UNITY, unityMeta, type IOldSheet } from "./unity.ts";
import type { IExporterDef, IExporterTemplateData, IPackedRect, IPackOptions } from "../types.ts";

type MustacheStatic = (typeof import("mustache"))["default"];

const list = listJson as IExporterDef[];

let mustachePromise: Promise<MustacheStatic> | null = null;

/**
 * Loads mustache and mustache-wax on demand, then applies the shared setup
 * (wax formatters and the exporter formatters) exactly once. The result is
 * cached, so concurrent callers share one chunk load. A rejected load resets
 * the cache so a transient chunk failure can be retried by the next call.
 */
function loadMustache(): Promise<MustacheStatic> {
  if (!mustachePromise) {
    const pending = Promise.all([import("mustache"), import("@jvitela/mustache-wax")]).then(([mustacheModule, waxModule]) => {
      const mustache = mustacheModule.default;
      waxModule.default(mustache);
      mustache.Formatters = formatters;
      return mustache;
    });
    mustachePromise = pending;
    pending.catch(() => {
      if (mustachePromise === pending) mustachePromise = null;
    });
  }
  return mustachePromise;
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

/**
 * The data file of one sheet. Over an `old` Unity sheet it keeps that one's import settings, which `kept` tells.
 */
async function exportData(exporter: IExporterDef, data: IPackedRect[], options: IPackOptions, old?: IOldSheet): Promise<{ text: string; kept: boolean }> {
  // Unity's .meta escapes and hashes, which a template cannot.
  if (exporter.type === UNITY) return unityMeta(data, options, old);
  return { text: await renderTemplate(exporter, data, options), kept: false };
}

async function startExporter(exporter: IExporterDef, data: IPackedRect[], options: IPackOptions): Promise<string> {
  return (await exportData(exporter, data, options)).text;
}

/**
 * Renders packed rect data through an exporter's Mustache template.
 * Templates are fetched on first use and cached on the exporter definition.
 * @param exporter - The exporter definition (from the list).,
 * @param data - Positioned rectangles from the packing pipeline.
 * @param options - Packing options for template configuration.
 * @returns The rendered output string.
 */
function renderTemplate(exporter: IExporterDef, data: IPackedRect[], options: IPackOptions): Promise<string> {
  return loadMustache().then(
    (mustache) =>
      new Promise<string>((resolve, reject) => {
        const { rects, config } = prepareData(data, options);
        const renderOptions: IExporterTemplateData = {
          rects: rects,
          config: config,
          appInfo: appInfo,
        };

        if (exporter.content) {
          finishExporter(mustache, exporter, renderOptions, resolve, reject);
          return;
        }

        // A custom format that was never written: fetching its empty name would export whatever the server answers.
        if (!exporter.template) {
          reject(new Error("The custom format has no template yet. Write it with the pencil button."));
          return;
        }

        GET(
          "static/exporters/" + exporter.template,
          null,
          (template: string) => {
            exporter.content = template;
            finishExporter(mustache, exporter, renderOptions, resolve, reject);
          },
          () => reject(new Error(exporter.template + " not found")),
        );
      }),
  );
}

function finishExporter(
  mustache: MustacheStatic,
  exporter: IExporterDef,
  renderOptions: IExporterTemplateData,
  resolve: (value: string | PromiseLike<string>) => void,
  reject: (reason?: unknown) => void,
): void {
  try {
    const ret = mustache.render(exporter.content!, renderOptions);
    resolve(ret);
  } catch (e) {
    reject(e instanceof Error ? e : new Error(String(e)));
  }
}

export { getExporterByType, exportData, startExporter, loadMustache };
export default list;
