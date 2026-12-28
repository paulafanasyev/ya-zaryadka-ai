(function (root) {
  'use strict';
  var API = root.YZ_API_BASE ? root.YZ_API_BASE.replace(/\/$/,'') + '/api' : '';
  var KEY = 'yz_child_device_token_v1';
  function token() { try { return localStorage.getItem(KEY) || ''; } catch (_) { return ''; } }
  function isPaired() { return token().length >= 32; }
  async function request(path, payload) {
    if (!API) throw new Error('Облачный сервер ещё не подключён. Локальная работа приложения доступна.');
    var response = await fetch(API + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token() },
      body: JSON.stringify(payload)
    });
    var data = await response.json().catch(function () { return {}; });
    if (!response.ok) throw new Error(data.message || data.error || 'Ошибка облачной синхронизации');
    return data;
  }
  function readLocalSessions() {
    try {
      var raw = localStorage.getItem('ya-zaryadka-ai/state/v1');
      var data = raw ? JSON.parse(raw) : {};
      return Array.isArray(data.sessions) ? data.sessions.slice(0, 100) : [];
    } catch (_) { return []; }
  }
  async function syncSessions(sessions) {
    if (!isPaired() || !Array.isArray(sessions) || !sessions.length || !navigator.onLine) return { skipped: true };
    return request('/device/sync', { sessions: sessions.slice(0, 100) });
  }
  async function syncFromLocal() {
    if (!isPaired() || !navigator.onLine || !API) return;
    try { await syncSessions(readLocalSessions()); } catch (_) { /* local mode remains available */ }
  }
  async function pair(code) {
    var value = String(code || '').replace(/\D/g, '');
    if (!API) throw new Error('Облачный сервер ещё не подключён.');
    if (!/^\d{6}$/.test(value)) throw new Error('Введите шестизначный код привязки');
    if (!navigator.onLine) throw new Error('Для привязки нужно подключение к интернету');
    var response = await fetch(API + '/device/pair', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: value, deviceLabel: /Android/i.test(navigator.userAgent) ? 'Android' : 'Web app' })
    });
    var data = await response.json().catch(function () { return {}; });
    if (!response.ok) throw new Error(data.error === 'pair_code_expired_or_used' ? 'Код истёк или уже использован. Создайте новый код в кабинете.' : (data.message || data.error || 'Не удалось привязать устройство'));
    localStorage.setItem(KEY, data.deviceToken);
    await syncSessions(readLocalSessions());
    return data;
  }
  root.YZCloudSync = { pair: pair, syncSessions: syncSessions, syncFromLocal: syncFromLocal, isPaired: isPaired };
  root.addEventListener('online', syncFromLocal);
  root.setTimeout(syncFromLocal, 3000);
})(window);
