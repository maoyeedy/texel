// Dev server: serves the app with Svelte HMR using Vite.
// Usage: bun run scripts/dev.ts

import { join } from "node:path";
import { createServer } from "vite";

const ROOT = join(import.meta.dir, "..");

async function dev(): Promise<void> {
  const server = await createServer({ configFile: join(ROOT, "vite.config.ts") });
  await server.listen();
  server.printUrls();
}

dev().catch((err) => {
  console.error(err);
  process.exit(1);
});
