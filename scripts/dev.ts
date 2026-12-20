// Dev server: serves the app with HMR using Bun.serve.
// Usage: bun run scripts/dev.ts

import { join } from 'node:path';

const ROOT = join(import.meta.dir, '..');
const SRC = join(ROOT, 'src', 'client');
const RESOURCES = join(SRC, 'resources');

const server = Bun.serve({
  port: 4000,
  hostname: '127.0.0.1',
  async fetch(req) {
    const url = new URL(req.url);
    let path = url.pathname;

    if (path === '/') path = '/index.html';

    // Serve static resources
    if (path.startsWith('/static/')) {
      const filePath = join(RESOURCES, path);
      const file = Bun.file(filePath);
      if (await file.exists()) return new Response(file);
    }

    // Serve index.html
    if (path === '/index.html') {
      const file = Bun.file(join(RESOURCES, 'index.html'));
      if (await file.exists()) return new Response(file);
    }

    // Bundle and serve the client entry
    if (path === '/static/js/index.js') {
      const result = await Bun.build({
        entrypoints: [join(SRC, 'index.ts')],
        target: 'browser',
        format: 'esm',
        define: {
          'process.env.NODE_ENV': '"development"',
          'PLATFORM': '"web"',
        },
      });
      if (result.success && result.outputs[0]) {
        return new Response(result.outputs[0], {
          headers: { 'Content-Type': 'application/javascript' },
        });
      }
      return new Response('Build failed', { status: 500 });
    }

    return new Response('Not found', { status: 404 });
  },
});

console.log(`Dev server running at http://${server.hostname}:${server.port}`);
