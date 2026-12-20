// Build script: bundles the web app with bun build and copies static assets.
// Usage: bun run scripts/build.ts

import { cp, mkdir, rm } from 'node:fs/promises';
import { join } from 'node:path';

const ROOT = join(import.meta.dir, '..');
const DIST = join(ROOT, 'dist');
const SRC = join(ROOT, 'src', 'client');
const RESOURCES = join(SRC, 'resources');

async function build() {
  console.log('Cleaning dist...');
  await rm(DIST, { recursive: true, force: true });
  await mkdir(DIST, { recursive: true });

  console.log('Bundling client...');
  const result = await Bun.build({
    entrypoints: [join(SRC, 'index.ts')],
    outdir: join(DIST, 'static', 'js'),
    target: 'browser',
    format: 'esm',
    splitting: true,
    minify: true,
    sourcemap: 'linked',
    define: {
      'process.env.NODE_ENV': '"production"',
      'PLATFORM': '"web"',
    },
  });

  if (!result.success) {
    console.error('Build failed:');
    for (const log of result.logs) console.error(log);
    process.exit(1);
  }

  console.log('Copying static assets...');
  await cp(join(RESOURCES, 'static'), join(DIST, 'static'), { recursive: true });
  await cp(join(RESOURCES, 'index.html'), join(DIST, 'index.html'));

  console.log('Build complete. Output in dist/');
  for (const output of result.outputs) {
    console.log(`  ${output.path} (${(output.size / 1024).toFixed(1)} KB)`);
  }
}

build().catch((err) => {
  console.error(err);
  process.exit(1);
});
