// Build script: bundles the web app with bun build and copies static assets.
// Usage: bun run scripts/build.ts

import { cp, mkdir, rm } from "node:fs/promises";
import { join } from "node:path";

const ROOT = join(import.meta.dir, "..");
const DIST = join(ROOT, "dist");
const SRC = join(ROOT, "src", "client");
const RESOURCES = join(SRC, "resources");

async function build() {
  console.log("Cleaning dist...");
  await rm(DIST, { recursive: true, force: true });
  await mkdir(DIST, { recursive: true });

  console.log("Bundling client...");
  const result = await Bun.build({
    entrypoints: [join(SRC, "index.ts")],
    outdir: join(DIST, "static", "js"),
    target: "browser",
    format: "esm",
    splitting: true,
    minify: true,
    sourcemap: "linked",
    naming: {
      entry: "[dir]/[name].[hash].js",
      chunk: "[dir]/[name].[hash].js",
      asset: "[dir]/[name].[hash].[ext]",
    },
    define: {
      "process.env.NODE_ENV": '"production"',
      PLATFORM: '"web"',
    },
    drop: ["console", "debugger"],
  });

  if (!result.success) {
    console.error("Build failed:");
    for (const log of result.logs) console.error(log);
    process.exit(1);
  }

  console.log("Copying static assets...");
  await cp(join(RESOURCES, "static"), join(DIST, "static"), { recursive: true });
  await cp(join(RESOURCES, "index.html"), join(DIST, "index.html"));

  // Bundle analysis: sort outputs by size, largest first.
  const outputs = [...result.outputs].sort((a, b) => b.size - a.size);
  const totalSize = outputs.reduce((sum, o) => sum + o.size, 0);

  console.log("");
  console.log("Build complete. Output in dist/");
  console.log("");
  console.log("Bundle analysis (largest first):");
  for (const output of outputs) {
    const pct = ((output.size / totalSize) * 100).toFixed(1);
    const label = output.path.replace(DIST, "").replace(/^[/\\]/, "");
    console.log(`  ${(output.size / 1024).toFixed(1).padStart(8)} KB  ${pct.padStart(5)}%  ${label}`);
  }
  console.log("");
  console.log(`  Total: ${(totalSize / 1024).toFixed(1)} KB across ${outputs.length} files`);
}

build().catch((err) => {
  console.error(err);
  process.exit(1);
});
