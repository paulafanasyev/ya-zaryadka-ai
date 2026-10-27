'use strict';

const path = require('node:path');
const express = require('express');

try { require('dotenv').config(); } catch (error) {
  if (error && error.code !== 'MODULE_NOT_FOUND') throw error;
}

const app = express();
const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, 'public');
const picoChat = require('./api/pico/chat.js');
const championVideo = require('./api/champion-video.js');

app.disable('x-powered-by');
app.set('trust proxy', 'loopback');

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(), geolocation=()');
  if (req.path.startsWith('/api/')) {
    res.setHeader('Cache-Control', 'no-store');
  }
  next();
});

app.use(express.json({ limit: '16kb', strict: true }));

function routeHandler(handler) {
  return (req, res, next) => {
    Promise.resolve(handler(req, res)).catch(next);
  };
}

app.get('/api/health', (_req, res) => {
  res.status(200).json({
    ok: true,
    service: 'ya-zaryadka-ai',
    aiConfigured: Boolean(process.env.AI_API_KEY && process.env.AI_BASE_URL),
  });
});

app.all('/api/pico/chat', routeHandler(picoChat));
app.all('/api/champion-video', routeHandler(championVideo));

app.use(express.static(PUBLIC_DIR, {
  dotfiles: 'deny',
  index: 'index.html',
  maxAge: '1h',
  setHeaders(res, filePath) {
    if (path.basename(filePath) === 'index.html' ||
        path.basename(filePath) === 'privacy.html' ||
        path.basename(filePath) === 'terms.html') {
      res.setHeader('Cache-Control', 'no-cache');
    }
  },
}));

app.use((req, res) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ error: 'not_found' });
  }
  return res.status(404).type('text/plain; charset=utf-8').send('Страница не найдена');
});

app.use((err, req, res, _next) => {
  if (res.headersSent) return;
  if (err && (err.type === 'entity.too.large' || err.status === 413)) {
    return res.status(413).json({ error: 'request_too_large' });
  }
  if (err && (err.type === 'entity.parse.failed' || err.status === 400)) {
    return res.status(400).json({ error: 'invalid_request' });
  }
  console.error('[server] request failed:', err && err.message ? err.message : 'unknown error');
  return res.status(500).json({ error: 'internal_error' });
});

function start() {
  const host = process.env.HOST || '127.0.0.1';
  const port = Number(process.env.PORT || 3000);
  const server = app.listen(port, host, () => {
    console.log('[server] Я-Зарядка AI listening on ' + host + ':' + port);
  });
  server.keepAliveTimeout = 65_000;
  server.headersTimeout = 66_000;
  server.requestTimeout = 60_000;
  const stop = (signal) => {
    console.log('[server] received ' + signal + ', closing');
    server.close((err) => {
      if (err) {
        console.error('[server] shutdown error:', err.message);
        process.exitCode = 1;
      }
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.once('SIGTERM', () => stop('SIGTERM'));
  process.once('SIGINT', () => stop('SIGINT'));
  return server;
}

if (require.main === module) start();

module.exports = { app, start };
