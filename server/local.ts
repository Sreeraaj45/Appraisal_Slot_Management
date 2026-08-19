import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { loadEnv, root } from './env.js';
import { handleApi } from './router.js';

const dist = join(root, 'dist');

loadEnv();

const mime: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

function send(res: ServerResponse, status: number, body?: unknown, headers: Record<string, string> = {}) {
  const payload = body === undefined ? '' : JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    ...headers,
  });
  res.end(payload);
}

async function readBody(req: IncomingMessage) {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  if (!chunks.length) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8')) as Record<string, unknown>;
  } catch {
    return {};
  }
}

function queryFromUrl(url: URL) {
  const query: Record<string, string> = {};
  url.searchParams.forEach((value, key) => {
    query[key] = value;
  });
  return query;
}

function serveStatic(req: IncomingMessage, res: ServerResponse) {
  if (!existsSync(dist)) {
    res.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Frontend is not built yet. Run npm run build, or use npm run dev.');
    return;
  }

  const url = new URL(req.url ?? '/', 'http://localhost');
  const requested = normalize(url.pathname).replace(/^(\.\.[/\\])+/, '');
  let filePath = join(dist, requested);
  if (requested === '/' || !extname(filePath) || !existsSync(filePath)) {
    filePath = join(dist, 'index.html');
  }
  if (!filePath.startsWith(dist) || !existsSync(filePath)) {
    res.writeHead(404).end('Not found');
    return;
  }
  const stats = statSync(filePath);
  res.writeHead(200, {
    'Content-Type': mime[extname(filePath)] ?? 'application/octet-stream',
    'Content-Length': stats.size,
  });
  createReadStream(filePath).pipe(res);
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');

  if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
    if (req.method === 'OPTIONS') {
      send(res, 204, undefined, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Content-Type, x-appraisal-token',
        'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS',
      });
      return;
    }

    const resource = url.pathname.replace(/^\/api\/?/, '').split('/').filter(Boolean)[0] ?? '';
    const tokenHeader = req.headers['x-appraisal-token'];
    const result = await handleApi({
      method: req.method ?? 'GET',
      resource,
      query: queryFromUrl(url),
      body: req.method === 'GET' || req.method === 'DELETE' ? {} : await readBody(req),
      token: typeof tokenHeader === 'string' ? tokenHeader : null,
    });
    send(res, result.status, result.status === 204 ? undefined : result.body ?? null);
    return;
  }

  serveStatic(req, res);
});

const port = Number(process.env.PORT ?? 8787);
server.on('error', (error: NodeJS.ErrnoException) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`Port ${port} is already in use. Stop the other process, or set PORT to a free port in .env.`);
    process.exit(1);
  }
  throw error;
});
server.listen(port, () => {
  console.log(`Appraisal server listening on http://localhost:${port}`);
});
