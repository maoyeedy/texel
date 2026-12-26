import { expect, test } from "bun:test";

import { getExporterByType, startExporter } from "../src/client/exporters/index.ts";

test("exporting a custom format with no template is an error, not a file", async () => {
  const custom = getExporterByType("custom")!;
  const content = custom.content;
  custom.content = "";
  try {
    await expect(startExporter(custom, [], { textureFormat: "png" })).rejects.toThrow("no template");
  } finally {
    custom.content = content;
  }
});
