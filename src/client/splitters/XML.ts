import Splitter, { type SplitterCheckCallback, type SplitterSplitCallback } from "./Splitter.ts";
import type { ISplitItem, ISplitOptions } from "../types.ts";

type XmlParser = (typeof import("xml2js"))["default"];

let parserPromise: Promise<XmlParser> | null = null;

/**
 * Loads the xml2js parser on demand and caches the result, so the parser and
 * its shims stay out of the initial bundle. Concurrent callers share one
 * chunk load. A rejected load resets the cache so a transient chunk failure
 * can be retried by the next call.
 */
function loadXmlParser(): Promise<XmlParser> {
  if (!parserPromise) {
    const pending = import("xml2js").then((module) => module.default);
    parserPromise = pending;
    pending.catch(() => {
      if (parserPromise === pending) parserPromise = null;
    });
  }
  return parserPromise;
}

/**
 * Attributes of a <sprite> element. xml2js reports attribute values as
 * strings; the numeric fields are typed as numbers because the split loop
 * coerces them in place with `*= 1` before use.
 */
interface IXmlSpriteAttributes {
  n: string;
  x: number;
  y: number;
  w: number;
  h: number;
  oX: number;
  oY: number;
  oW: number;
  oH: number;
  r: string;
}

/** A <sprite> element as produced by xml2js, with its attributes under "$". */
interface IXmlSprite {
  $: IXmlSpriteAttributes;
}

/** Root of a TextureAtlas XML document as produced by xml2js. */
interface IXmlDocument {
  TextureAtlas: {
    sprite: IXmlSprite[];
  };
}

/** Splits an XML (TextureAtlas) sheet descriptor. */
export default class XML extends Splitter {
  static check(data: string, cb: SplitterCheckCallback): void {
    // A matching result requires a root TextureAtlas element, which cannot
    // exist unless the literal tag is present; answer synchronously without
    // loading the parser.
    if (data.indexOf("<TextureAtlas") === -1) {
      cb(false);
      return;
    }

    loadXmlParser().then(
      (xmlParser) => {
        try {
          xmlParser.parseString(data, (err, atlas: IXmlDocument) => {
            if (err) {
              cb(false);
              return;
            }

            cb(atlas.TextureAtlas && Array.isArray(atlas.TextureAtlas.sprite));
          });
        } catch (e) {
          cb(false);
        }
      },
      () => cb(false),
    );
  }

  static split(data: string, options: ISplitOptions, cb: SplitterSplitCallback): void {
    const res: ISplitItem[] = [];

    loadXmlParser().then(
      (xmlParser) => {
        try {
          xmlParser.parseString(data, (err, atlas: IXmlDocument) => {
            if (err) {
              cb(res);
              return;
            }

            const list = atlas.TextureAtlas.sprite;

            for (const entry of list) {
              const item = entry.$;

              item.x *= 1;
              item.y *= 1;
              item.w *= 1;
              item.h *= 1;
              item.oX *= 1;
              item.oY *= 1;
              item.oW *= 1;
              item.oH *= 1;

              const trimmed = item.w < item.oW || item.h < item.oH;

              res.push({
                name: Splitter.fixFileName(item.n),
                frame: {
                  x: item.x,
                  y: item.y,
                  w: item.w,
                  h: item.h,
                },
                spriteSourceSize: {
                  x: item.oX,
                  y: item.oY,
                  w: item.w,
                  h: item.h,
                },
                sourceSize: {
                  w: item.oW,
                  h: item.oH,
                },
                rotated: item.r === "y",
                trimmed: trimmed,
              });
            }

            cb(res);
          });
        } catch (e) {
          // Ignore malformed data; return the entries collected so far.
        }

        cb(res);
      },
      () => {
        // The parser chunk could not be loaded; mirror the malformed-data path.
        cb(res);
      },
    );
  }

  static get type(): string {
    return "XML";
  }
}
