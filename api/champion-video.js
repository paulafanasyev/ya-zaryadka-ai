'use strict';

// Same-origin streaming proxy for the exercise videos. Forward byte ranges and
// stream with backpressure; do not buffer multi-hundred-megabyte MP4 files.
const { Readable } = require('node:stream');
const { pipeline } = require('node:stream/promises');

const PUBLIC_KEY = 'https://disk.yandex.ru/d/aMRqnRdfC2boVA';
const ALLOWED = new Set([
  '20250213_211815.mp4',
  '20250213_211847.mp4',
  '20250213_211932.mp4',
  '20250213_212246.mp4',
  '20250213_212723.mp4',
  '2_5276136515888507513 (1).mp4',
  'IMG_9844.MOV',
  'Видео WhatsApp 2025-03-24 в 20.31.10_47862fea.mp4',
  'Видео WhatsApp 2025-03-24 в 20.31.57_330d7a97.mp4',
  'Видео WhatsApp 2025-03-24 в 20.33.07_4ad5144b.mp4',
  'Видео WhatsApp 2025-03-24 в 20.33.30_85b44e44.mp4',
]);

const sourceCache = new Map();
const SOURCE_CACHE_MS = 60_000;
const METADATA_TIMEOUT_MS = 8_000;
const UPSTREAM_HEADERS_TIMEOUT_MS = 15_000;

function sendError(res, status, message) {
  if (res.headersSent) {
    if (!res.destroyed) res.destroy();
    return;
  }
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.end(JSON.stringify({ error: message }));
}

// Limit the wait for upstream response headers, but clear the timer as soon as
// headers arrive. The combined signal remains active for client cancellation
// without imposing an arbitrary timeout on the video body itself.
async function fetchResponseHeaders(url, options, clientSignal, timeoutMs) {
  const timeoutController = new AbortController();
  const signal = AbortSignal.any([clientSignal, timeoutController.signal]);
  const timer = setTimeout(() => {
    timeoutController.abort(new DOMException('Upstream response headers timed out', 'TimeoutError'));
  }, timeoutMs);

  try {
    return await fetch(url, { ...options, signal });
  } finally {
    clearTimeout(timer);
  }
}

async function sourceUrlFor(filename, clientSignal) {
  const cached = sourceCache.get(filename);
  if (cached && cached.expiresAt > Date.now()) return cached.url;

  const metadataUrl = new URL('https://cloud-api.yandex.net/v1/disk/public/resources');
  metadataUrl.searchParams.set('public_key', PUBLIC_KEY);
  metadataUrl.searchParams.set('path', '/' + filename);

  const response = await fetch(metadataUrl, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.any([clientSignal, AbortSignal.timeout(METADATA_TIMEOUT_MS)]),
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

async function cancelBody(response) {
  if (response.body) await response.body.cancel().catch(() => {});
}

async function streamVideo(req, res, filename, clientSignal, retryStaleUrl = true) {
  const url = await sourceUrlFor(filename, clientSignal);
  const headers = {};
  const range = req.headers.range;
  if (typeof range === 'string' && /^bytes=\d*-\d*(?:,\d*-\d*)*$/.test(range)) {
    headers.Range = range;
  }
  if (typeof req.headers['if-range'] === 'string') {
    headers['If-Range'] = req.headers['if-range'];
  }

  const upstream = await fetchResponseHeaders(url, {
    method: req.method,
    headers,
    redirect: 'follow',
  }, clientSignal, UPSTREAM_HEADERS_TIMEOUT_MS);

  if (upstream.status === 403 && retryStaleUrl) {
    sourceCache.delete(filename);
    await cancelBody(upstream);
    return streamVideo(req, res, filename, clientSignal, false);
  }

  if (![200, 206, 416].includes(upstream.status)) {
    const status = upstream.status;
    await cancelBody(upstream);
    throw new Error('Yandex video HTTP ' + status);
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

  if (req.method === 'HEAD' || !upstream.body) {
    await cancelBody(upstream);
    res.end();
    return;
  }

  // pipeline provides backpressure and propagates both upstream and client
  // socket errors instead of leaving an unhandled stream error behind.
  await pipeline(Readable.fromWeb(upstream.body), res);
}

module.exports = async function championVideoHandler(req, res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    return sendError(res, 405, 'Method not allowed');
  }

  let filename = typeof req.query?.file === 'string' ? req.query.file : '';
  if (!filename && typeof req.url === 'string') {
    try {
      filename = new URL(req.url, 'https://localhost').searchParams.get('file') || '';
    } catch {
      filename = '';
    }
  }
  if (!ALLOWED.has(filename)) return sendError(res, 404, 'Exercise video not found');

  const controller = new AbortController();
  const abortForDisconnectedClient = () => {
    if (!controller.signal.aborted) {
      controller.abort(new Error('Client disconnected'));
    }
  };
  const onResponseClose = () => {
    if (!res.writableEnded) abortForDisconnectedClient();
  };

  req.once('aborted', abortForDisconnectedClient);
  res.once('close', onResponseClose);

  try {
    await streamVideo(req, res, filename, controller.signal);
  } catch (err) {
    // A disconnected client should end quietly; don't misreport it as a
    // failure of the upstream video provider.
    if (controller.signal.aborted) {
      if (!res.writableEnded && !res.destroyed) res.destroy();
      return;
    }
    console.error('[champion-video] stream failed:', err && err.message ? err.message : err);
    const timedOut = err && (err.name === 'TimeoutError' || err.name === 'AbortError');
    sendError(res, timedOut ? 504 : 502, 'Exercise video is temporarily unavailable');
  } finally {
    req.removeListener('aborted', abortForDisconnectedClient);
    res.removeListener('close', onResponseClose);
  }
};
