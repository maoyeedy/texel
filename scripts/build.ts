// Build script: bundles the web app with Vite and reports bundle sizes.
// Usage: bun run scripts/build.ts

import { readdir, stat } from "node:fs/promises";
import { join, relative } from "node:path";
import { build as viteBuild } from "vite";

const ROOT = join(import.meta.dir, "..");
const DIST = join(ROOT, "dist");

async function listFiles(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = await Promise.all(
    entries.map(async (entry) => {
      const path = join(dir, entry.name);
      return entry.isDirectory() ? listFiles(path) : [path];
    }),
  );
  return files.flat();
}

async function build(): Promise<void> {
  console.log("Bundling client with Vite...");
  await viteBuild({ configFile: join(ROOT, "vite.config.ts") });

  const files = (await listFiles(DIST)).filter((path) => path.endsWith(".js"));
  const outputs = await Promise.all(files.map(async (path) => ({ path, size: (await stat(path)).size })));
  outputs.sort((a, b) => b.size - a.size);
  const totalSize = outputs.reduce((sum, output) => sum + output.size, 0);

  console.log("");
  console.log("Build complete. Output in dist/");
  console.log("");
  console.log("Bundle analysis (largest first):");
  for (const output of outputs) {
    const pct = ((output.size / totalSize) * 100).toFixed(1);
    const label = relative(DIST, output.path);
    console.log(`  ${(output.size / 1024).toFixed(1).padStart(8)} KB  ${pct.padStart(5)}%  ${label}`);
  }
  console.log("");
  console.log(`  Total: ${(totalSize / 1024).toFixed(1)} KB across ${outputs.length} files`);
}

build().catch((err) => {
  console.error(err);
  process.exit(1);
});
