'use strict';
const express = require('express');
const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb', strict: true }));
app.use(express.urlencoded({ extended: false, limit: '32kb' }));
const { cors } = require('./api/_lib/common');
app.use('/api', (req, res, next) => {
  cors(req, res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (['/pico/chat', '/champion-video'].includes(req.path)) return next();
  if (process.env.YZ_CLOUD_ENABLED !== 'true') {
    return res.status(503).json({
      error: 'cloud_features_disabled',
      message: 'Облачные функции включаются только после подтверждения российского размещения и обновления документов о персональных данных.'
    });
  }
  return next();
});

const routes = [
  ['/api/pico/chat', require('../api/pico/chat')],
  ['/api/champion-video', require('../api/champion-video')],
  ['/api/auth/register', require('./api/auth/register')],
  ['/api/auth/login', require('./api/auth/login')],
  ['/api/auth/me', require('./api/auth/me')],
  ['/api/auth/logout', require('./api/auth/logout')],
  ['/api/parent/children', require('./api/parent/children')],
  ['/api/parent/pair-code', require('./api/parent/pair-code')],
  ['/api/parent/stats', require('./api/parent/stats')],
  ['/api/device/pair', require('./api/device/pair')],
  ['/api/device/sync', require('./api/device/sync')],
  ['/api/streams/index', require('./api/streams/index')],
  ['/api/streams/join', require('./api/streams/join')],
  ['/api/admin/summary', require('./api/admin/summary')],
  ['/api/admin/plans', require('./api/admin/plans')],
  ['/api/payments/plans', require('./api/payments/plans')],
  ['/api/payments/checkout', require('./api/payments/checkout')],
  ['/api/payments/status', require('./api/payments/status')],
  ['/api/payments/notify/tbank', require('./api/payments/notify/tbank')],
  ['/api/payments/notify/alfa', require('./api/payments/notify/alfa')]
];
for (const [path, handler] of routes) app.all(path, handler);

app.get('/health', async (_req, res) => {
  try {
    const { query } = require('./api/_lib/db');
    await query('SELECT 1 AS ok');
    res.status(200).json({ ok: true, service: 'ya-zaryadka-api', dataRegion: 'ru' });
  } catch (error) {
    res.status(error.statusCode || 503).json({ ok: false, error: 'service_not_ready' });
  }
});
app.use((_req, res) => res.status(404).json({ error: 'not_found' }));
app.use((error, _req, res, _next) => {
  console.error('[api]', error && error.message ? error.message : 'unknown_error');
  res.status(400).json({ error: 'invalid_request' });
});

const port = Number(process.env.PORT) || 3000;
const host = process.env.HOST || '0.0.0.0';
app.listen(port, host, () => {
  console.log('Ya-Zaryadka API listening on ' + host + ':' + port);
});
