'use strict';
const express = require('express');
const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb', strict: true }));
app.use(express.urlencoded({ extended: false, limit: '32kb' }));
const { cors } = require('./backend/api/_lib/common');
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
  ['/api/pico/chat', require('./api/pico/chat')],
  ['/api/champion-video', require('./api/champion-video')],
  ['/api/auth/register', require('./backend/api/auth/register')],
  ['/api/auth/login', require('./backend/api/auth/login')],
  ['/api/auth/me', require('./backend/api/auth/me')],
  ['/api/auth/logout', require('./backend/api/auth/logout')],
  ['/api/parent/children', require('./backend/api/parent/children')],
  ['/api/parent/pair-code', require('./backend/api/parent/pair-code')],
  ['/api/parent/stats', require('./backend/api/parent/stats')],
  ['/api/device/pair', require('./backend/api/device/pair')],
  ['/api/device/sync', require('./backend/api/device/sync')],
  ['/api/streams/index', require('./backend/api/streams/index')],
  ['/api/streams/join', require('./backend/api/streams/join')],
  ['/api/admin/summary', require('./backend/api/admin/summary')],
  ['/api/admin/plans', require('./backend/api/admin/plans')],
  ['/api/payments/plans', require('./backend/api/payments/plans')],
  ['/api/payments/checkout', require('./backend/api/payments/checkout')],
  ['/api/payments/status', require('./backend/api/payments/status')],
  ['/api/payments/notify/tbank', require('./backend/api/payments/notify/tbank')],
  ['/api/payments/notify/alfa', require('./backend/api/payments/notify/alfa')]
];
for (const [path, handler] of routes) app.all(path, handler);

app.get('/health', async (_req, res) => {
  try {
    const { query } = require('./backend/api/_lib/db');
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
app.listen(port, '0.0.0.0', () => {
  console.log('Ya-Zaryadka API listening on port ' + port);
});
