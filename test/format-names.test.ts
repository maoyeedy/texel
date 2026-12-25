import { expect, test } from "bun:test";
import { getExporterByType } from "../src/cli/exporter.ts";

test.each([
  ["Unity", "Unity"],
  ["TexturePacker (.tpsheet)", "Unity3D"],
  ["Unity3D", "Unity3D"],
  ["Unreal Engine", "UnrealEngine"],
  ["PixiJS", "pixi.js"],
  ["CSS", "css (modern)"],
  ["CSS (legacy)", "css (old)"],
])("the command line accepts the format name %s", (name, type) => {
  expect(getExporterByType(name)?.type).toBe(type);
});
