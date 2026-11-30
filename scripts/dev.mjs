import http from 'node:http';
import { watch } from 'node:fs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createLocalEnv } from './local-runtime.mjs';

const run = promisify(execFile);
const port = Number(process.env.PORT || 8787);
const previewScript = '/__local_preview.js';
const revisionPath = '/__local_preview/revision';
let revision = crypto.randomUUID();
let worker;

async function build() {
  await run(process.execPath, ['scripts/build.mjs'], { windowsHide: true });
  const nextRevision = crypto.randomUUID();
  const bundle = new URL('../dist/server/index.js', import.meta.url);
  bundle.searchParams.set('revision', nextRevision);
  const { default: nextWorker } = await import(bundle.href);
  worker = nextWorker;
  revision = nextRevision;
  console.log('Live Preview build ready.');
}

await build();
const { env, close } = createLocalEnv();
let rebuildTimer;
let rebuilding = false;
let pending = false;

function scheduleBuild() {
  clearTimeout(rebuildTimer);
  rebuildTimer = setTimeout(async () => {
    pending = true;
    if (rebuilding) return;
    rebuilding = true;
    while (pending) {
      pending = false;
      try {
        await build();
      } catch (error) {
        console.error(error.stderr || error.message);
      }
    }
    rebuilding = false;
  }, 150);
}

const watchers = [
  watch('src', { recursive: true }, scheduleBuild),
  watch('.', (_event, filename) => {
    if (filename === 'tailwind.config.cjs') scheduleBuild();
  }),
];

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://localhost:${port}`);
    if (req.method === 'GET' && url.pathname === revisionPath) {
      res.writeHead(200, { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' });
      res.end(revision);
      return;
    }
    if (req.method === 'GET' && url.pathname === previewScript) {
      res.writeHead(200, { 'Content-Type': 'application/javascript', 'Cache-Control': 'no-store' });
      res.end(`
        const revision = new URL(import.meta.url).searchParams.get('revision');
        async function checkForChanges() {
          try {
            const response = await fetch('${revisionPath}', { cache: 'no-store' });
            if (response.ok && await response.text() !== revision) location.reload();
          } catch {
            // Keep checking while the local server restarts.
          }
          setTimeout(checkForChanges, 750);
        }
        checkForChanges();
      `);
      return;
    }

    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const headers = new Headers();
    for (const [key, value] of Object.entries(req.headers)) {
      if (value) headers.set(key, Array.isArray(value) ? value.join(',') : value);
    }
    const host = req.headers.host === `127.0.0.1:${port}` ? '127.0.0.1' : 'localhost';
    const request = new Request(`http://${host}:${port}${req.url}`, {
      method: req.method,
      headers,
      ...(!['GET', 'HEAD'].includes(req.method) ? { body: Buffer.concat(chunks) } : {}),
    });
    const pageRevision = revision;
    const response = await worker.fetch(request, env);
    const responseHeaders = Object.fromEntries(response.headers);
    const isHtml = response.headers.get('Content-Type')?.startsWith('text/html');
    if (url.pathname === '/assets/app.js' || url.pathname === '/assets/app.css') {
      responseHeaders['cache-control'] = 'no-store';
    }

    if (req.method === 'HEAD') {
      res.writeHead(response.status, responseHeaders).end();
    } else if (isHtml) {
      const html = (await response.text()).replace(
        /("\/assets\/app\.(?:js|css))"/g,
        `$1?revision=${pageRevision}"`,
      );
      const preview = `<script type="module" src="${previewScript}?revision=${pageRevision}"></script>`;
      res.writeHead(response.status, responseHeaders).end(html.replace('</body>', preview + '</body>'));
    } else {
      const body = Buffer.from(await response.arrayBuffer());
      res.writeHead(response.status, responseHeaders).end(body);
    }
  } catch (error) {
    console.error(error.message);
    res.writeHead(500).end('Local server error');
  }
});

server.listen(port, '127.0.0.1', () => {
  console.log(`Live Preview: http://localhost:${port}/?demo=1\nAdmin: http://localhost:${port}/admin\nReal data: http://localhost:${port}/`);
});

process.on('SIGINT', () => {
  for (const watcher of watchers) watcher.close();
  clearTimeout(rebuildTimer);
  server.close(() => {
    close();
    process.exit(0);
  });
});
