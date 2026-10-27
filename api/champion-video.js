'use strict';

// Same-origin streaming proxy for the nine short, mapped exercise clips.
// The browser cannot reliably play Yandex Disk's cross-origin attachment URLs, so
// this function forwards Range requests and returns video/mp4 without Content-Disposition.
const { Readable } = require('node:stream');

const PUBLIC_KEY = 'https://disk.yandex.ru/d/aMRqnRdfC2boVA';
const ALLOWED = new Set([
  '20250213_211815.mp4',
  '20250213_211847.mp4',
  '20250213_211932.mp4',
  '20250213_212246.mp4',
  '20250213_212723.mp4',
  '2_5276136515888507513 (1).mp4',
  'Видео WhatsApp 2025-03-24 в 20.31.10_47862fea.mp4',
  'Видео WhatsApp 2025-03-24 в 20.31.57_330d7a97.mp4',
  'Видео WhatsApp 2025-03-24 в 20.33.07_4ad5144b.mp4',
  'Видео WhatsApp 2025-03-24 в 20.33.30_85b44e44.mp4',
]);

const sourceCache = new Map();
const SOURCE_CACHE_MS = 60_000;

function sendError(res, status, message) {
  if (res.headersSent) {
    res.destroy();
    return;
  }
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.end(JSON.stringify({ error: message }));
}

async function sourceUrlFor(filename) {
  const cached = sourceCache.get(filename);
  if (cached && cached.expiresAt > Date.now()) return cached.url;

  const metadataUrl = new URL('https://cloud-api.yandex.net/v1/disk/public/resources');
  metadataUrl.searchParams.set('public_key', PUBLIC_KEY);
  metadataUrl.searchParams.set('path', '/' + filename);

  const response = await fetch(metadataUrl, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) throw new Error('Yandex metadata HTTP ' + response.status);

  const metadata = await response.json();
  if (metadata.name !== filename || metadata.type !== 'file' || metadata.mime_type !== 'video/mp4') {
    throw new Error('Yandex resource does not match an allowed MP4 file');
  }
  const fileUrl = new URL(metadata.file);
  if (fileUrl.protocol !== 'https:' || fileUrl.hostname !== 'downloader.disk.yandex.ru') {
    throw new Error('Unexpected Yandex download host');
  }

  sourceCache.set(filename, { url: fileUrl.href, expiresAt: Date.now() + SOURCE_CACHE_MS });
  return fileUrl.href;
}

async function streamVideo(req, res, filename, retryStaleUrl = true) {
  const url = await sourceUrlFor(filename);
  const headers = {};
  if (typeof req.headers.range === 'string' && /^bytes=\d*-\d*(?:,\d*-\d*)*$/.test(req.headers.range)) {
    headers.Range = req.headers.range;
  }
  if (typeof req.headers['if-range'] === 'string') headers['If-Range'] = req.headers['if-range'];

  const upstream = await fetch(url, {
    method: req.method,
    headers,
    redirect: 'follow',
    signal: AbortSignal.timeout(12_000),
  });

  if (upstream.status === 403 && retryStaleUrl) {
    sourceCache.delete(filename);
    if (upstream.body) await upstream.body.cancel().catch(() => {});
    return streamVideo(req, res, filename, false);
  }
  if (![200, 206, 416].includes(upstream.status)) {
    if (upstream.body) await upstream.body.cancel().catch(() => {});
    throw new Error('Yandex video HTTP ' + upstream.status);
  }

  res.statusCode = upstream.status;
  res.setHeader('Content-Type', 'video/mp4');
  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('Cache-Control', 'private, max-age=60');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');

  for (const header of ['content-length', 'content-range', 'last-modified', 'etag']) {
    const value = upstream.headers.get(header);
    if (value) res.setHeader(header, value);
  }

  // Do not forward Yandex's Content-Disposition: attachment; the client is a video element.
  if (req.method === 'HEAD' || !upstream.body) {
    if (upstream.body) await upstream.body.cancel().catch(() => {});
    res.end();
    return;
  }
  Readable.fromWeb(upstream.body).pipe(res);
}

module.exports = async function championVideoHandler(req, res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    return sendError(res, 405, 'Method not allowed');
  }

  let filename = typeof req.query?.file === 'string' ? req.query.file : '';
  if (!filename && typeof req.url === 'string') {
    try { filename = new URL(req.url, 'https://localhost').searchParams.get('file') || ''; } catch {}
  }
  if (!ALLOWED.has(filename)) return sendError(res, 404, 'Exercise video not found');

  try {
    await streamVideo(req, res, filename);
  } catch (err) {
    console.error('[champion-video] stream failed:', err && err.message ? err.message : err);
    sendError(res, err && err.name === 'TimeoutError' ? 504 : 502, 'Exercise video is temporarily unavailable');
  }
};
