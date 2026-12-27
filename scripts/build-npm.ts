// Builds what the npm package texel-cli ships: the command as one file for Node, and the licences of the code in it.
// Usage: bun run scripts/build-npm.ts

import { rm } from "node:fs/promises";
import { join } from "node:path";
import { $ } from "bun";

const ROOT = join(import.meta.dir, "..");
const OUT = join(ROOT, "dist-cli");
const META = join(OUT, "meta.json");

await rm(OUT, { recursive: true, force: true });
await $`bun build --tsconfig-override tsconfig.compile.json src/cli/index.ts --target=node --banner=${"#!/usr/bin/env node"} --outfile=dist-cli/texel.js --metafile=dist-cli/meta.json`
  .cwd(ROOT)
  .quiet();

const { inputs } = (await Bun.file(META).json()) as { inputs: Record<string, unknown> };
const packages = new Set(Object.keys(inputs).flatMap((path) => /node_modules\/((?:@[^/]+\/)?[^/]+)\//.exec(path)?.[1] ?? []));
const texts = [`jpeg-js\n\n${await Bun.file(join(ROOT, "src/cli/vendor/LICENSE.jpeg-js")).text()}`];
for (const name of [...packages].sort()) texts.push(`${name}\n\n${await Bun.file(join(ROOT, "node_modules", name, "LICENSE")).text()}`);
await Bun.write(join(OUT, "THIRD-PARTY-LICENSES.txt"), `${texts.map((text) => text.trim()).join("\n\n----\n\n")}\n`);
await rm(META);
console.log(`dist-cli/texel.js, with licences of jpeg-js, ${[...packages].sort().join(", ")}`);
