'use strict';
const crypto = require('node:crypto');
const { query } = require('./db');

const ALLOWED_ORIGINS = new Set([
  'https://paulafanasyev.github.io',
  'https://xn----8sbapnu4bzhe.xn--p1ai',
  'https://www.xn----8sbapnu4bzhe.xn--p1ai',
  'https://ya-zaryadka-ai.vercel.app',
  'https://ya-zaryadka-ai-xongphavietnam-8810.vercel.app',
  'capacitor://localhost',
  'https://localhost',
  'http://localhost'
]);
function cors(req, res) {
  const origin = req.headers.origin;
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, OPTIONS');
    res.setHeader('Access-Control-Max-Age', '86400');
  }
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
}
function send(res, status, payload) { return res.status(status).json(payload); }
function body(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  try { return JSON.parse(req.body || '{}'); } catch { return {}; }
}
function hash(value) { return crypto.createHash('sha256').update(String(value)).digest('hex'); }
function safeEqual(a, b) {
  const left = Buffer.from(String(a || ''));
  const right = Buffer.from(String(b || ''));
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}
function bearer(req) {
  const value = String(req.headers.authorization || '');
  const match = /^Bearer\s+(.+)$/i.exec(value);
  return match ? match[1].trim() : '';
}
async function parentFromRequest(req) {
  const token = bearer(req);
  if (!token || token.length < 32) return null;
  const rows = await query(
    'SELECT p.id, p.email FROM parent_sessions s JOIN parents p ON p.id=s.parent_id WHERE s.token_hash=$1 AND s.revoked_at IS NULL AND s.expires_at > now() LIMIT 1',
    [hash(token)]
  );
  return rows[0] || null;
}
async function requireParent(req, res) {
  const parent = await parentFromRequest(req);
  if (!parent) { send(res, 401, { error: 'unauthorized' }); return null; }
  return parent;
}
async function requireAdmin(req, res) {
  const parent = await requireParent(req, res);
  if (!parent) return null;
  const allow = (process.env.YZ_ADMIN_EMAILS || '').split(',').map(x => x.trim().toLowerCase()).filter(Boolean);
  if (!allow.includes(String(parent.email).toLowerCase())) {
    send(res, 403, { error: 'admin_only' });
    return null;
  }
  return parent;
}
async function childFromDevice(req) {
  const token = bearer(req);
  if (!token || token.length < 32) return null;
  const rows = await query(
    'SELECT d.id AS device_id, d.child_id FROM child_devices d WHERE d.token_hash=$1 AND d.revoked_at IS NULL LIMIT 1',
    [hash(token)]
  );
  if (!rows[0]) return null;
  await query('UPDATE child_devices SET last_seen_at=now() WHERE id=$1', [rows[0].device_id]);
  return rows[0];
}
function method(req, res, allowed) {
  if (req.method === 'OPTIONS') { res.status(204).end(); return false; }
  if (!allowed.includes(req.method)) {
    res.setHeader('Allow', allowed.join(', '));
    send(res, 405, { error: 'method_not_allowed' });
    return false;
  }
  return true;
}
function newToken() { return crypto.randomBytes(32).toString('base64url'); }
function emailValid(v) { return typeof v === 'string' && v.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v); }
module.exports = { cors, send, body, hash, safeEqual, bearer, parentFromRequest, requireParent, requireAdmin, childFromDevice, method, newToken, emailValid, query };
