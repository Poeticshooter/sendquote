#!/usr/bin/env node
'use strict';

/**
 * SendQuote local dev server (zero dependencies).
 *
 * - Serves static files from ../public
 * - Routes /api/<name> to the CommonJS handler in ../api/<name>.js,
 *   adapting Node's req/res to the small Vercel-style surface the
 *   handlers use: req.body (parsed JSON), req.query, req.headers,
 *   req.method, res.status(code).json(obj), res.setHeader, res.end.
 * - /api/webhook is special: Razorpay signature verification needs the
 *   exact raw bytes, so the body is NOT JSON-parsed. Instead the handler
 *   gets req.rawBody (Buffer) and req.body = {}. The request stream is
 *   also made replayable so a handler that reads the stream itself
 *   (as it would on Vercel with bodyParser disabled) still works.
 *
 * Usage:  npm start            (PORT env var, default 4173)
 * Note:   this server does not load .env automatically. Export vars in
 *         your shell first, e.g.  set -a; source .env; set +a; npm start
 */

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT, 'public');
const API_DIR = path.join(ROOT, 'api');
const PORT = Number(process.env.PORT) || 4173;
const MAX_BODY_BYTES = 2 * 1024 * 1024; // state saves are capped at 512KB server-side; 2MB is generous headroom

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.map': 'application/json; charset=utf-8',
};

function sendJson(res, statusCode, obj) {
  const payload = JSON.stringify(obj);
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Content-Length', Buffer.byteLength(payload));
  res.end(payload);
}

/** Add the Vercel-style helpers handlers expect onto Node's ServerResponse. */
function adaptResponse(res) {
  res.status = function status(code) {
    res.statusCode = code;
    return res;
  };
  res.json = function json(obj) {
    if (!res.headersSent) {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
    }
    res.end(JSON.stringify(obj));
    return res;
  };
  res.send = function send(body) {
    if (body !== null && typeof body === 'object' && !Buffer.isBuffer(body)) {
      return res.json(body);
    }
    res.end(body);
    return res;
  };
  // res.setHeader and res.end are native and pass through unchanged.
  return res;
}

/** Read the full request body as a Buffer, enforcing a size cap. */
function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        const err = new Error('Request body too large');
        err.statusCode = 413;
        reject(err);
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

/**
 * After consuming the stream for req.rawBody, let a webhook handler that
 * reads the stream itself (Vercel bodyParser:false style) still see the
 * bytes, via 'data'/'end' listeners or async iteration.
 */
function makeStreamReplayable(req, buffer) {
  const originalOn = req.on.bind(req);
  req.on = function on(event, listener) {
    if (event === 'data') {
      if (buffer.length > 0) process.nextTick(() => listener(buffer));
      return req;
    }
    if (event === 'end') {
      process.nextTick(() => listener());
      return req;
    }
    return originalOn(event, listener);
  };
  req[Symbol.asyncIterator] = async function* asyncIterator() {
    if (buffer.length > 0) yield buffer;
  };
}

async function handleApi(req, res, pathname, query) {
  const name = pathname.slice('/api/'.length);

  // Only a bare handler name is allowed — no slashes, dots, or traversal.
  if (!/^[A-Za-z0-9_-]+$/.test(name)) {
    return sendJson(res, 404, { error: 'not_found' });
  }

  const handlerPath = path.join(API_DIR, `${name}.js`);
  if (!fs.existsSync(handlerPath)) {
    return sendJson(res, 404, { error: 'not_found' });
  }

  let handler;
  try {
    // Pick up handler edits without restarting (lib/* stays cached, so
    // e.g. a pg Pool in lib/store.js is not recreated on every request).
    delete require.cache[require.resolve(handlerPath)];
    handler = require(handlerPath);
  } catch (err) {
    console.error(`[dev-server] failed to load api/${name}.js:`, err);
    return sendJson(res, 500, { error: 'server_error' });
  }
  if (typeof handler !== 'function') {
    console.error(`[dev-server] api/${name}.js does not export a function`);
    return sendJson(res, 500, { error: 'server_error' });
  }

  req.query = query;
  // req.method and req.headers (incl. cookie) are native and pass through.

  try {
    if (name === 'webhook') {
      // Raw bytes for signature verification; never JSON-parse here.
      const raw = await readBody(req);
      req.rawBody = raw;
      req.body = {};
      makeStreamReplayable(req, raw);
    } else if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'DELETE') {
      req.body = {};
      req.resume(); // drain anything unexpected so the socket stays clean
    } else {
      const raw = await readBody(req);
      req.rawBody = raw;
      if (raw.length === 0) {
        req.body = {};
      } else {
        try {
          req.body = JSON.parse(raw.toString('utf8'));
        } catch {
          return sendJson(res, 400, { error: 'invalid_json' });
        }
      }
    }
  } catch (err) {
    if (err && err.statusCode === 413) {
      return sendJson(res, 413, { error: 'payload_too_large' });
    }
    console.error('[dev-server] failed reading request body:', err);
    return sendJson(res, 500, { error: 'server_error' });
  }

  adaptResponse(res);
  try {
    await handler(req, res);
    if (!res.writableEnded) {
      console.error(`[dev-server] api/${name}.js finished without ending the response`);
      sendJson(res, 500, { error: 'server_error' });
    }
  } catch (err) {
    console.error(`[dev-server] error in api/${name}.js:`, err);
    if (!res.headersSent && !res.writableEnded) {
      sendJson(res, 500, { error: 'server_error' });
    } else if (!res.writableEnded) {
      res.end();
    }
  }
}

function serveStatic(req, res, pathname) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return sendJson(res, 405, { error: 'method_not_allowed' });
  }

  let relPath;
  try {
    relPath = decodeURIComponent(pathname);
  } catch {
    return sendJson(res, 400, { error: 'bad_request' });
  }

  // Mirror vercel.json: /app serves the SPA shell; / serves index.html.
  if (relPath === '/' || relPath === '/app') relPath = '/index.html';

  // Resolve inside PUBLIC_DIR and refuse anything that escapes it
  // (path traversal via ../, encoded dots, absolute paths, etc.).
  let filePath = path.resolve(PUBLIC_DIR, `.${relPath}`);
  if (filePath !== PUBLIC_DIR && !filePath.startsWith(PUBLIC_DIR + path.sep)) {
    return sendJson(res, 403, { error: 'forbidden' });
  }

  // cleanUrls parity: /pricing -> /pricing.html when that file exists.
  if (!path.extname(filePath) && !fs.existsSync(filePath)) {
    const withHtml = `${filePath}.html`;
    if (fs.existsSync(withHtml)) filePath = withHtml;
  }

  fs.stat(filePath, (statErr, stats) => {
    if (statErr || !stats.isFile()) {
      res.statusCode = 404;
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.end(req.method === 'HEAD' ? undefined : '404 Not Found');
      return;
    }

    const contentType =
      MIME_TYPES[path.extname(filePath).toLowerCase()] || 'application/octet-stream';
    res.statusCode = 200;
    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Length', stats.size);
    res.setHeader('Cache-Control', 'no-cache'); // dev: always revalidate

    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    const stream = fs.createReadStream(filePath);
    stream.on('error', (err) => {
      console.error('[dev-server] static file error:', err);
      if (!res.headersSent) sendJson(res, 500, { error: 'server_error' });
      else res.end();
    });
    stream.pipe(res);
  });
}

const server = http.createServer((req, res) => {
  let url;
  try {
    url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  } catch {
    return sendJson(res, 400, { error: 'bad_request' });
  }

  const pathname = url.pathname;
  const query = Object.fromEntries(url.searchParams.entries());

  if (pathname === '/api' || pathname.startsWith('/api/')) {
    handleApi(req, res, pathname, query).catch((err) => {
      console.error('[dev-server] unhandled API error:', err);
      if (!res.headersSent && !res.writableEnded) {
        sendJson(res, 500, { error: 'server_error' });
      }
    });
    return;
  }

  serveStatic(req, res, pathname);
});

function listApiRoutes() {
  try {
    return fs
      .readdirSync(API_DIR)
      .filter((file) => file.endsWith('.js'))
      .sort()
      .map((file) => `/api/${file.slice(0, -'.js'.length)}`);
  } catch {
    return [];
  }
}

server.listen(PORT, () => {
  const routes = listApiRoutes();
  console.log(`SendQuote dev server listening on http://localhost:${PORT}`);
  console.log(`  static:  ${PUBLIC_DIR}  (/ and /app -> index.html, cleanUrls on)`);
  if (routes.length > 0) {
    console.log('  api routes:');
    for (const route of routes) console.log(`    ${route}`);
  } else {
    console.log('  api routes: (none found in api/ yet)');
  }
  if (!process.env.AUTH_SECRET) {
    console.log('  note: AUTH_SECRET not set — local-dev fallback secret will be used.');
  }
  if (!process.env.DATABASE_URL) {
    console.log('  note: DATABASE_URL not set — using the local JSON file store (data/db.json).');
  }
});
