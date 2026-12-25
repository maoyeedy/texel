// The sprites as a data file describes them: named, cropped and scaled. The page and the CLI both build them here.

import type { IPackedRect, IPackOptions } from "../types.ts";

/** Pack options augmented with computed fields for rendering. */
export interface IPreparedConfig extends IPackOptions {
  imageName: string;
  imageFile: string;
  format: string;
  scale: number;
  base64Prefix: string;
}

/** A sprite's name from its file. The Unity format hashes it into the sprite's id, so a change breaks references in users' projects. */
export function spriteName(file: string, options: IPackOptions): string {
  let name = file;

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

  return name;
}

export function prepareData(data: IPackedRect[], options: IPackOptions): { rects: IPackedRect[]; config: IPreparedConfig } {
  const opt = Object.assign({}, options) as IPreparedConfig;

  opt.imageName = opt.imageName || "texture";
  opt.imageFile = opt.imageFile || opt.imageName + "." + options.textureFormat!;
  opt.format = opt.format || "RGBA8888";
  opt.scale = opt.scale || 1;
  opt.base64Prefix = options.textureFormat === "png" ? "data:image/png;base64," : "data:image/jpeg;base64,";

  const ret: IPackedRect[] = [];

  for (const item of data) {
    const name = spriteName((item.originalFile || item.file)!, options);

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
