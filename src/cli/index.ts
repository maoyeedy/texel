// CLI entry point for bun compile (AOT).
// Packs images from a directory into a sprite sheet without a browser.
// Usage: ftp <input-dir> <output-dir> [options]

import { readdir, mkdir } from 'node:fs/promises';
import { join, extname } from 'node:path';

interface CliOptions {
  input: string;
  output: string;
  width: number;
  height: number;
  padding: number;
  extrude: number;
  exporter: string;
  format: string;
}

function parseArgs(args: string[]): CliOptions {
  const opts: CliOptions = {
    input: '.',
    output: './out',
    width: 2048,
    height: 2048,
    padding: 2,
    extrude: 1,
    exporter: 'JSON (hash)',
    format: 'png',
  };

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--width' || arg === '-w') opts.width = parseInt(args[++i], 10);
    else if (arg === '--height' || arg === '-h') opts.height = parseInt(args[++i], 10);
    else if (arg === '--padding' || arg === '-p') opts.padding = parseInt(args[++i], 10);
    else if (arg === '--extrude' || arg === '-e') opts.extrude = parseInt(args[++i], 10);
    else if (arg === '--exporter' || arg === '-x') opts.exporter = args[++i];
    else if (arg === '--format' || arg === '-f') opts.format = args[++i];
    else if (!arg.startsWith('-')) {
      if (opts.input === '.') opts.input = arg;
      else opts.output = arg;
    }
  }

  return opts;
}

async function countImages(dir: string): Promise<number> {
  const entries = await readdir(dir, { withFileTypes: true });
  let count = 0;
  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const ext = extname(entry.name).toLowerCase();
    if (ext === '.png' || ext === '.jpg' || ext === '.jpeg') count++;
  }
  return count;
}

async function main() {
  const args = process.argv.slice(2);
  if (args.length === 0 || args[0] === '--help') {
    console.log('Usage: ftp <input-dir> <output-dir> [options]');
    console.log('');
    console.log('Options:');
    console.log('  -w, --width <px>      Sheet width (default: 2048)');
    console.log('  -h, --height <px>     Sheet height (default: 2048)');
    console.log('  -p, --padding <px>    Padding between sprites (default: 2)');
    console.log('  -e, --extrude <px>    Extrude pixels (default: 1)');
    console.log('  -x, --exporter <name> Exporter type (default: "JSON (hash)")');
    console.log('  -f, --format <fmt>    Image format: png|jpg (default: png)');
    process.exit(0);
  }

  const opts = parseArgs(args);
  console.log(`Input:  ${opts.input}`);
  console.log(`Output: ${opts.output}`);
  console.log(`Sheet:  ${opts.width}x${opts.height}`);

  await mkdir(opts.output, { recursive: true });

  const count = await countImages(opts.input);
  console.log(`Found ${count} images`);

  if (count === 0) {
    console.error('No images found in input directory');
    process.exit(1);
  }

  // Full CLI packing requires image dimension detection and canvas-based
  // rendering, which need native bindings not available in bun compile AOT.
  // The web app remains the primary interface. This binary demonstrates
  // the bun compile AOT pipeline.
  console.log('');
  console.log('CLI packing is not yet fully implemented.');
  console.log('Use the web app for full functionality.');
  console.log('This binary demonstrates the bun compile AOT pipeline.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
