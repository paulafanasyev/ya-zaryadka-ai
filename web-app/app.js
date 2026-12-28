(function () {
'use strict';
var C = window.YZCore, YZ = window.YZDetector;
var $ = function (s) { return document.querySelector(s); };
var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
var fmtDate = function (t) { return new Date(t).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' }); };
var fmtTime = function (t) { return new Date(t).toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); };
function plural(n, a, b, c) { n = Math.abs(n) % 100; var n1 = n % 10; if (n > 10 && n < 20) return c; if (n1 > 1 && n1 < 5) return b; if (n1 === 1) return a; return c; }

// ---------- storage ----------
var state;
function load() {
  try { var raw = localStorage.getItem(C.STORAGE_KEY); state = raw ? C.sanitize(JSON.parse(raw)) : C.initialData(); }
  catch (e) { state = C.initialData(); }
  state = C.applyInterest(state);
  save();
}
function save() { try { localStorage.setItem(C.STORAGE_KEY, JSON.stringify(state)); } catch (e) { toast('Не получилось сохранить данные на устройстве.'); } }
function update(fn) { var n = fn(state); if (n) { state = n; save(); } return !!n; }

// ---------- PIN (PBKDF2, соль, блокировка после 5 ошибок) ----------
var PIN_KEY = 'yz_parent_pin_v2', LOCK_KEY = 'yz_parent_lock_v1', ITER = 150000, FREE = 5, BASE_LOCK = 30000, MAX_LOCK = 900000;
function hex(b) { return Array.prototype.map.call(b, function (x) { return x.toString(16).padStart(2, '0'); }).join(''); }
function unhex(h) { var a = new Uint8Array(h.length / 2); for (var i = 0; i < a.length; i++) a[i] = parseInt(h.substr(i * 2, 2), 16); return a; }
function readJ(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
async function derive(pin, salt, iter) {
  var key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  var bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: unhex(salt), iterations: iter }, key, 256);
  return hex(new Uint8Array(bits));
}
function safeEq(a, b) { if (a.length !== b.length) return false; var r = 0; for (var i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; }
function hasPin() { var r = readJ(PIN_KEY); return !!(r && r.salt && r.hash); }
async function savePin(pin) {
  var salt = hex(crypto.getRandomValues(new Uint8Array(16)));
  localStorage.setItem(PIN_KEY, JSON.stringify({ v: 2, salt: salt, hash: await derive(pin, salt, ITER), iter: ITER }));
  localStorage.removeItem(LOCK_KEY);
}
async function verifyPin(pin) {
  var now = Date.now(), lock = readJ(LOCK_KEY) || { fails: 0, until: 0 };
  if (lock.until > now) return { ok: false, lockedMs: lock.until - now, left: 0 };
  var rec = readJ(PIN_KEY); if (!rec) return { ok: false, lockedMs: 0, left: 0 };
  if (safeEq(await derive(pin, rec.salt, rec.iter || ITER), rec.hash)) { localStorage.removeItem(LOCK_KEY); return { ok: true }; }
  var fails = (lock.fails || 0) + 1;
  var until = fails >= FREE ? now + Math.min(MAX_LOCK, BASE_LOCK * Math.pow(2, fails - FREE)) : 0;
  localStorage.setItem(LOCK_KEY, JSON.stringify({ fails: fails, until: until }));
  return { ok: false, lockedMs: until ? until - now : 0, left: Math.max(0, FREE - fails) };
}

// ---------- UI state ----------
var ui = { tab: 'home', coloringCat: '', screen: null, ob: 0, obName: '', obAge: 8, obConsent: false, obSkin: null, deedCat: 'deed', parentUntil: 0, ptab: 'inbox', pin: '', pinMode: null, pinFirst: '', pinMsg: '', pinBusy: false, confirmDel: false, result: null, menuView: null, championReturnTab: 'workout' };
var PARENT_TTL = 15 * 60 * 1000;
function parentOpen() { return Date.now() < ui.parentUntil; }
function touchParent() { if (parentOpen()) ui.parentUntil = Date.now() + PARENT_TTL; }

// ---------- icons ----------
var IC = {
  heart: '<svg viewBox="0 0 24 24"><defs><linearGradient id="hg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff3b3b"/><stop offset="1" stop-color="#c8101a"/></linearGradient></defs><path fill="url(#hg)" d="M12 21.2s-8.3-5-10.2-10.1C.4 7.3 2.7 3.6 6.6 3.6c2.2 0 3.8 1.2 5.4 3.2 1.6-2 3.2-3.2 5.4-3.2 3.9 0 6.2 3.7 4.8 7.5C20.3 16.2 12 21.2 12 21.2z"/><path d="M6.5 6.4c-1.5.3-2.4 1.6-2.3 3" stroke="#ff9a9a" stroke-width="1.3" fill="none" stroke-linecap="round"/></svg>',
  bolt: '<svg viewBox="0 0 24 24"><defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffb52e"/><stop offset="1" stop-color="#e8781a"/></linearGradient></defs><path fill="url(#bg)" d="M14.2 1.5 4.5 13.6h6.4L8.8 22.5 19.5 9.6h-6.6z"/></svg>',
  pig: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M19.2 9.3a7 7 0 0 0-3-3.3l.6-2.7-2.9 1.6A9 9 0 0 0 12 4.8c-4.5 0-8 2.9-8 6.6 0 1.9 1 3.6 2.5 4.8v3.6h3.1v-2.3c.8.2 1.6.4 2.4.4s1.7-.1 2.5-.4v2.3h3v-3.7c.9-.7 1.6-1.6 2.1-2.6h1.9V9.3zM15.6 11a1 1 0 1 1 0-2 1 1 0 0 1 0 2z"/></svg>',
  hheart: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 20.5s-7.6-4.6-9.3-9.2C1.5 7.8 3.6 4.5 7 4.5c2 0 3.5 1.1 5 2.9 1.5-1.8 3-2.9 5-2.9 3.4 0 5.5 3.3 4.3 6.8-1.7 4.6-9.3 9.2-9.3 9.2z"/></svg>',
  hbolt: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M13.8 2 5 13.2h6l-2 8.8 10-12h-6.3z"/></svg>',
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M3.5 10.5 12 4l8.5 6.5V20a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1z"/><path d="M9.5 21v-6h5v6M7 12h2.5v2.5H7zM14.5 12H17v2.5h-2.5z"/></svg>',
  award: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><circle cx="12" cy="9" r="6"/><path d="m12 6.3.9 1.8 2 .3-1.4 1.4.3 2-1.8-.9-1.8.9.3-2-1.4-1.4 2-.3z"/><path d="M8 14 6 21l3-1.5L11 22l1-7M16 14l2 7-3-1.5L13 22"/></svg>',
  run: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="14.5" cy="4.5" r="2"/><path d="m5 21 3.6-5.5 3 2.2V22M7.5 11.5l3.2-3.3 3.6 1 2.4 3.4 3 .4M10.7 8.2 9 14.5"/></svg>',
  thumb: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="m12 2.5 2.2 1.6 2.7-.1.8 2.6 2.2 1.6-.9 2.6.9 2.6-2.2 1.6-.8 2.6-2.7-.1L12 19.5l-2.2-1.6-2.7.1-.8-2.6-2.2-1.6.9-2.6-.9-2.6 2.2-1.6.8-2.6 2.7.1z"/><path d="M9 11h1.6v4H9zM10.6 14.6h3.6a1 1 0 0 0 1-.8l.4-2a.9.9 0 0 0-.9-1.1h-2.2l.3-1.6a.8.8 0 0 0-1.5-.5l-.7 2.2"/></svg>',
  grid: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3.5" y="3.5" width="7" height="7" rx="2.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="2.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="2.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="2.5"/></svg>',
  wallet: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M7 3.5h9l2.5 4H4.5zM3 9h18a1 1 0 0 1 1 1v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-9a1 1 0 0 1 1-1z"/><text x="12" y="18.5" text-anchor="middle" font-size="8.5" font-weight="800" font-family="Montserrat,sans-serif" fill="#fff">$</text></svg>',
  user: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 1.5 21 6.7v10.6L12 22.5 3 17.3V6.7z"/><circle cx="12" cy="9.8" r="2.6" fill="#fff"/><path d="M7.5 16.5c.6-2.3 2.4-3.6 4.5-3.6s3.9 1.3 4.5 3.6" fill="#fff"/></svg>',
  info: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 3 1 8.5 12 14l9-4.5V16h2V8.5zM5.5 12.6v3.9C7 18.3 9.4 19.5 12 19.5s5-1.2 6.5-3v-3.9L12 16z"/></svg>',
  gear: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M13.8 2h-3.6l-.6 2.8-1.6.9-2.7-.9-1.8 3.1 2.1 1.9v1.8l-2.1 1.9 1.8 3.1 2.7-.9 1.6.9.6 2.8h3.6l.6-2.8 1.6-.9 2.7.9 1.8-3.1-2.1-1.9V9.8l2.1-1.9-1.8-3.1-2.7.9-1.6-.9zM12 8.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7z"/></svg>',
  lockf: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M7 10V7.5a5 5 0 0 1 10 0V10h1a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2zm2.5 0h5V7.5a2.5 2.5 0 0 0-5 0z"/><circle cx="12" cy="16" r="1.7" fill="#fff"/></svg>',
  bolt2: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M14 1.5 4.5 13.8h6.3L9.6 22.5l9.9-12.4h-6.3z"/></svg>',
  speak: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M4 9h3.5L12 4.5v15L7.5 15H4a1 1 0 0 1-1-1v-4a1 1 0 0 1 1-1z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12" stroke="currentColor" stroke-width="1.9" fill="none" stroke-linecap="round"/></svg>',
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M8 5.5v13a.8.8 0 0 0 1.2.7l10.3-6.5a.8.8 0 0 0 0-1.4L9.2 4.8A.8.8 0 0 0 8 5.5z"/></svg>',
  pause: '<svg viewBox="0 0 24 24"><rect x="6" y="5" width="4" height="14" rx="1.2" fill="currentColor"/><rect x="14" y="5" width="4" height="14" rx="1.2" fill="currentColor"/></svg>',
  chev: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m9 5 7 7-7 7"/></svg>',
  hands: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 4.2C10.7 2.8 9 2 7.3 2 4.3 2 2 4.4 2 7.3c0 4.3 4.6 8 10 12.7 5.4-4.7 10-8.4 10-12.7C22 4.4 19.7 2 16.7 2c-1.7 0-3.4.8-4.7 2.2z"/><path fill="#fff" d="M9.3 8.7c.6-.6 1.6-.6 2.2 0l.5.5.5-.5c.6-.6 1.6-.6 2.2 0s.6 1.6 0 2.2L12 13.6l-2.7-2.7c-.6-.6-.6-1.6 0-2.2z"/></svg>',
  flower: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2.5a3.2 3.2 0 0 1 3 4.3 3.2 3.2 0 0 1 4.4 3.9 3.2 3.2 0 0 1-1.7 5.6A3.2 3.2 0 0 1 12 19a3.2 3.2 0 0 1-5.7-2.7 3.2 3.2 0 0 1-1.7-5.6A3.2 3.2 0 0 1 9 6.8a3.2 3.2 0 0 1 3-4.3z"/><circle cx="12" cy="11.6" r="2.7" fill="#fff"/></svg>'
};
IC.mute = '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M4 9h3.5L12 4.5v15L7.5 15H4a1 1 0 0 1-1-1v-4a1 1 0 0 1 1-1z"/><path d="m16 9 6 6m0-6-6 6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
IC.note = '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M9 18.5a3 3 0 1 1-2-2.83V5.5l12-2.5v12a3 3 0 1 1-2-2.83V7.4L9 9.1z"/></svg>';
IC.noteOff = '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M9 18.5a3 3 0 1 1-2-2.83V5.5l12-2.5v12a3 3 0 1 1-2-2.83V7.4L9 9.1z" opacity=".45"/><path d="M3 3l18 18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';
IC.lock = IC.lockf; IC.star = IC.bolt2; IC.menu = IC.grid; IC.gift = IC.award;
var GID = 0;
var HEART_SVG = IC.heart, BOLT_SVG = IC.bolt;
Object.defineProperty(IC, 'heart', { get: function () { var id = 'hg' + (++GID); return HEART_SVG.replace('id="hg"', 'id="' + id + '"').replace('url(#hg)', 'url(#' + id + ')'); } });
Object.defineProperty(IC, 'bolt', { get: function () { var id = 'bg' + (++GID); return BOLT_SVG.replace('id="bg"', 'id="' + id + '"').replace('url(#bg)', 'url(#' + id + ')'); } });
function coin(kind, n) { var k = { h: 'heart', b: 'bolt', p: 'pig' }[kind]; return '<span class="coin ' + kind + '">' + IC[k] + '<span class="num">' + n + '</span></span>'; }
function logo(cls) { return '<div class="logo ' + (cls || '') + '"><span>ЯЗАРЯДКА</span><i>Ai</i></div>'; }
function avatar(size) { return '<span class="avatar" style="width:' + size + 'px;height:' + size + 'px">' + piko('idle', Math.round(size * 0.86), true) + '</span>'; }
var SKINS = {
  green: { name: 'Зелёный', g: 'oklch(68% 0.15 152)', gl: 'oklch(80% 0.12 150)', gd: 'oklch(46% 0.11 156)', scr: 'oklch(27% 0.05 165)', eye: 'oklch(93% 0.1 150)', acc: 'oklch(86% 0.16 92)', cheek: 'oklch(74% 0.13 18)', cool: false },
  blue: { name: 'Синий', g: 'oklch(62% 0.15 250)', gl: 'oklch(78% 0.1 245)', gd: 'oklch(42% 0.13 258)', scr: 'oklch(24% 0.05 262)', eye: 'oklch(88% 0.12 210)', acc: 'oklch(80% 0.15 195)', cheek: 'oklch(70% 0.12 330)', cool: true }
};
function skinOf(k) { return SKINS[k] || SKINS[(typeof state !== 'undefined' && state && state.settings && state.settings.skin) || 'green'] || SKINS.green; }
function pikoFace(s, P) {
  var e = P.eye, wh = 'oklch(99% 0.01 220)';
  var cheeks = P.cool ? '' : '<ellipse cx="34" cy="65" rx="5" ry="3" fill="' + P.cheek + '" opacity=".8"/><ellipse cx="83" cy="65" rx="5" ry="3" fill="' + P.cheek + '" opacity=".8"/>';
  var eyes = P.cool
    ? '<g class="eyes"><rect class="eye" x="37" y="49" width="17" height="10" rx="5" fill="' + e + '"/><rect class="eye" x="63" y="49" width="17" height="10" rx="5" fill="' + e + '"/></g><rect x="40" y="51" width="5" height="2.5" rx="1.2" fill="' + wh + '"/><rect x="66" y="51" width="5" height="2.5" rx="1.2" fill="' + wh + '"/>'
    : '<g class="eyes"><rect class="eye" x="39" y="45" width="13" height="17" rx="6.5" fill="' + e + '"/><rect class="eye" x="65" y="45" width="13" height="17" rx="6.5" fill="' + e + '"/></g><circle cx="45" cy="50" r="2.6" fill="' + wh + '"/><circle cx="71" cy="50" r="2.6" fill="' + wh + '"/>';
  if (s === 'happy') return (P.cool ? '<path d="M37 57q8.5-9 17 0M63 57q8.5-9 17 0" stroke="' + e + '" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M50 66q8 6 16 0" stroke="' + e + '" stroke-width="4" fill="none" stroke-linecap="round"/>'
      : '<path d="M38 56q7-11 14 0M64 56q7-11 14 0" stroke="' + e + '" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M48 64h20q0 9-10 9t-10-9z" fill="' + e + '"/><path d="M53 69.5q5 3 10 0" stroke="' + P.cheek + '" stroke-width="2.4" fill="none" stroke-linecap="round"/>') + cheeks +
    '<g class="spark" fill="' + P.acc + '"><path d="M104 18l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"/><path d="M14 22l1.4 3.6 3.6 1.4-3.6 1.4L14 32l-1.4-3.6L9 27l3.6-1.4z"/></g>';
  if (s === 'thinking') return '<g transform="translate(4 -4)">' + eyes + '</g><circle cx="62" cy="68" r="3" fill="' + e + '"/><g class="dots" fill="' + P.acc + '"><circle cx="92" cy="14" r="3.6"/><circle cx="102" cy="9" r="4.4"/><circle cx="113" cy="5" r="5"/></g>';
  if (s === 'speaking') return eyes + cheeks + '<rect class="mouth" x="52" y="64" width="13" height="8" rx="4" fill="' + e + '"/>';
  if (s === 'error') return '<path d="M39 53l12-4M78 53l-12-4" stroke="' + e + '" stroke-width="4" stroke-linecap="round"/><rect x="40" y="55" width="11" height="9" rx="4.5" fill="' + e + '"/><rect x="66" y="55" width="11" height="9" rx="4.5" fill="' + e + '"/>' +
    '<path d="M50 71q8-6 16 0" stroke="' + e + '" stroke-width="3.5" fill="none" stroke-linecap="round"/><path d="M88 40q4 6 0 8.5q-4-2.5 0-8.5z" fill="oklch(80% 0.09 230)"/>';
  return eyes + cheeks + (P.cool ? '<path d="M52 67q6 3 12-1" stroke="' + e + '" stroke-width="3.5" fill="none" stroke-linecap="round"/>' : '<path d="M51 66q7 6 14 0" stroke="' + e + '" stroke-width="3.5" fill="none" stroke-linecap="round"/>');
}
function piko(st, size, live, skin) {
  st = st || 'idle';
  var P = skinOf(skin), k = skin || (state && state.settings && state.settings.skin) || 'green';
  var ears = P.cool
    ? '<path d="M18 50q0-36 42-36t42 36" stroke="' + P.gd + '" stroke-width="5" fill="none"/><rect x="4" y="42" width="16" height="28" rx="8" fill="' + P.gd + '"/><rect x="100" y="42" width="16" height="28" rx="8" fill="' + P.gd + '"/><rect x="8" y="50" width="8" height="12" rx="4" fill="' + P.acc + '"/><rect x="104" y="50" width="8" height="12" rx="4" fill="' + P.acc + '"/>'
    : '<circle cx="12" cy="56" r="8" fill="' + P.gd + '"/><circle cx="12" cy="56" r="3" fill="' + P.acc + '"/><circle cx="108" cy="56" r="8" fill="' + P.gd + '"/><circle cx="108" cy="56" r="3" fill="' + P.acc + '"/>';
  var ant = P.cool
    ? '<path d="M60 22 L68 8" stroke="' + P.gd + '" stroke-width="4" stroke-linecap="round"/><circle class="ant" cx="69" cy="7" r="5" fill="' + P.acc + '"/>'
    : '<line x1="60" y1="24" x2="60" y2="12" stroke="' + P.gd + '" stroke-width="4" stroke-linecap="round"/><circle class="ant" cx="60" cy="10" r="6" fill="' + P.acc + '"/><circle cx="58" cy="8" r="1.8" fill="oklch(97% 0.04 95)"/>';
  var badge = P.cool
    ? '<path d="M50 97h20M50 103h14" stroke="' + P.acc + '" stroke-width="3.5" stroke-linecap="round"/>'
    : '<path d="M62 89l-8 11h6l-2 9 9-12h-6z" fill="' + P.acc + '"/>';
  return '<svg class="piko" ' + (live ? 'data-live ' : '') + 'data-skin="' + k + '" data-state="' + st + '" viewBox="0 0 120 120" width="' + size + '" height="' + size + '" aria-hidden="true"><g class="body">' +
    '<ellipse cx="60" cy="116" rx="30" ry="3.5" fill="oklch(30% 0.05 200)" opacity=".18"/>' +
    '<path d="M38 96q-11 2-13 12" stroke="' + P.gd + '" stroke-width="7" fill="none" stroke-linecap="round"/><path class="arm-r" d="M82 96q11 2 13 12" stroke="' + P.gd + '" stroke-width="7" fill="none" stroke-linecap="round"/>' +
    '<rect x="34" y="84" width="52" height="30" rx="' + (P.cool ? 11 : 15) + '" fill="' + P.g + '"/>' + badge + ant +
    (P.cool ? '' : ears) +
    '<rect x="14" y="22" width="92" height="68" rx="' + (P.cool ? 24 : 32) + '" fill="' + P.g + '"/>' +
    '<path d="M32 30q28-10 56 0" stroke="' + P.gl + '" stroke-width="5" fill="none" stroke-linecap="round" opacity=".9"/>' +
    (P.cool ? ears : '') +
    '<rect class="screen" x="24" y="34" width="72" height="46" rx="' + (P.cool ? 16 : 22) + '" fill="' + P.scr + '"/>' +
    '<g class="face">' + pikoFace(st, P) + '</g></g></svg>';
}
var pikoMood = 'idle';
function setPiko(s) { pikoMood = s; document.querySelectorAll('.piko[data-live]').forEach(function (el) { if (el.getAttribute('data-state') === s) return; el.setAttribute('data-state', s); var f = el.querySelector('.face'); if (f) f.innerHTML = pikoFace(s, skinOf(el.getAttribute('data-skin'))); }); }

// ---------- нативная оболочка (Capacitor: Android / iOS) ----------
var NATIVE = (function () {
  var Cap = (typeof window !== 'undefined' && window.Capacitor) || null;
  var on = !!(Cap && Cap.isNativePlatform && Cap.isNativePlatform());
  function plug(name) { if (!on) return null; try { return (Cap.registerPlugin ? Cap.registerPlugin(name) : null) || (Cap.Plugins && Cap.Plugins[name]) || null; } catch (e) { return (Cap.Plugins && Cap.Plugins[name]) || null; } }
  return { on: on, platform: on && Cap.getPlatform ? Cap.getPlatform() : 'web', tts: plug('TextToSpeech'), awake: plug('KeepAwake'), app: plug('App'), splash: plug('SplashScreen'), bar: plug('StatusBar') };
})();
// ---------- голос Пико ----------
// Пико использует встроенную Ирину Piper в Android-релизе; если её нет (например, в web-сборке), автоматически выбирает русский голос устройства.
var VQ = { cur: null, queue: [], timer: 0, keep: 0, gen: 0, cancelledAt: 0, fails: 0, ok: 0, warned: false };
function bundledTTS() { return window.PikoBundledTTS || null; }
function canTalk() { var t = bundledTTS(); return state.settings.voice && !!(t && typeof t.speak === 'function' && (t.isBundled || (typeof t.available === 'function' && t.available()))); }
function showSub(text) { document.querySelectorAll('[data-sub]').forEach(function (el) { el.textContent = text; }); }
function say(text, o) {
  o = o || {};
  if (!text) return;
  var item = { text: text, prio: o.prio || 2, mood: o.mood, onend: o.onend, gen: VQ.gen };
  if (VQ.cur) {
    if (item.prio === 1) { if (item.onend) item.onend(); return; }
    if (o.interrupt && item.prio >= VQ.cur.prio) { VQ.queue = VQ.queue.filter(function (q) { return q.prio >= 3 && q.onend; }); stopCurrent(true); VQ.queue.unshift(item); return pump(); }
    if (item.prio >= 3) { var i = 0; while (i < VQ.queue.length && VQ.queue[i].prio >= 3) i++; VQ.queue.splice(i, 0, item); }
    else { VQ.queue = VQ.queue.filter(function (q) { return q.prio >= 3 || q.onend; }); VQ.queue.push(item); }
    return;
  }
  VQ.queue.push(item); pump();
}
function stopCurrent(silent) {
  clearTimeout(VQ.timer); clearInterval(VQ.keep);
  var c = VQ.cur; VQ.cur = null;
  if (c) c.done = true;
  try {
    if (bundledTTS()) bundledTTS().stop().catch(function () { });
    else if ('speechSynthesis' in window) { speechSynthesis.cancel(); VQ.cancelledAt = Date.now(); }
  } catch (e) { }
  if (c && c.onend && !silent) c.onend();
}
function pump() {
  if (VQ.cur || !VQ.queue.length) return;
  var it = VQ.queue.shift(); VQ.cur = it;
  showSub(it.text); setPiko('speaking');
  var finished = function () {
    if (it.done) return; it.done = true;
    clearTimeout(VQ.timer); clearInterval(VQ.keep);
    if (VQ.cur === it) VQ.cur = null;
    if (!VQ.queue.length) setPiko(it.mood || 'idle');
    if (it.onend) it.onend();
    pump();
  };
  var est = Math.min(12000, 1100 + it.text.length * 72);
  try { if (typeof Music !== 'undefined') Music.duck(true); } catch (e) { }
  var fin0 = finished; finished = function () { if (!VQ.queue.length) { try { Music.duck(false); } catch (e) { } } fin0(); };

  if (canTalk() && bundledTTS()) {
    var b = bundledTTS();
    VQ.timer = setTimeout(function () { VQ.fails++; voiceProblem('bundled'); finished(); }, est + 15000);
    b.speak(it.text).then(function () { VQ.ok++; VQ.fails = 0; finished(); }).catch(function () {
      VQ.fails++;
      voiceProblem('bundled');
      finished();
    });
    return;
  }

  // Без встроенного нейросетевого голоса и без явно выбранного родителем
  // системного голоса оставляем текстовую подсказку. Не подменяем Пико
  // браузерным синтезатором, который звучит роботизированно и зависит от ОС.
  voiceProblem('bundled');
  VQ.timer = setTimeout(finished, est);
}
function voiceProblem(kind) {
  if (VQ.warned) return; VQ.warned = true;
  toast(kind === 'bundled'
    ? 'Голос Пико не запустился. Проверьте громкость и наличие русского синтезатора речи в настройках телефона.'
    : 'Голос Пико недоступен.'); 
}
function voiceInfo() {
  var t = bundledTTS();
  if (t && t.isBundled) return Promise.resolve('Встроенный офлайн-голос Пико: Irina (Piper).');
  if (!window.PikoVoice) return Promise.resolve('Модуль голосового выбора не загружен.');
  var cfg = window.PikoVoice.get();
  return window.PikoVoice.voices().then(function (list) {
    var chosen = cfg.mode === 'system' ? list.find(function (v) { return v.id === cfg.voice || v.name === cfg.voice; }) : list.find(function (v) { return v.female && v.local; }) || list.find(function (v) { return v.local; }) || list.find(function (v) { return v.female; }) || list[0];
    return chosen ? 'Голос телефона: ' + chosen.name + (chosen.local ? ' (доступен офлайн).' : ' (нужен интернет).') : 'Русский голос телефона не найден. Установите его в настройках синтеза речи.';
  });
}
function voiceInfoNative() { return voiceInfo(); }
function speak(text, after) {
  setAvatarTalking(true);
  clearTimeout(window.__avatarTalkTimer);
  window.__avatarTalkTimer = setTimeout(function () { setAvatarTalking(false); }, Math.max(1200, (text || '').length * 55));
  say(text, { prio: 3, mood: after, interrupt: true });
}

function hush() { VQ.gen++; VQ.queue = []; stopCurrent(true); }

// ---------- музыка для зарядки (генерируется Web Audio, без файлов и авторских прав) ----------
var Music = (function () {
  var ctx = null, master = null, duckG = null, noiseBuf = null, timer = 0, playing = false, step = 0, nextT = 0;
  var BPM = 124, SPB = 60 / BPM / 4; // длительность 1/16
  // I–V–vi–IV в до мажоре: корни баса и аккорды (MIDI)
  var PROG = [[48, [60, 64, 67]], [43, [59, 62, 67]], [45, [57, 60, 64]], [41, [57, 60, 65]]];
  var MEL = [[72, 0, 76, 0, 79, 0, 76, 0, 72, 0, 74, 76, 0, 0, 0, 0], [71, 0, 74, 0, 79, 0, 74, 0, 71, 0, 74, 0, 79, 81, 79, 0], [72, 0, 76, 0, 81, 0, 79, 0, 76, 0, 72, 0, 76, 0, 0, 0], [72, 0, 77, 0, 81, 0, 77, 0, 84, 0, 81, 0, 79, 0, 77, 76]];
  var BASS = [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0];
  function hz(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  function ensure() {
    if (ctx) return true;
    var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
    try { ctx = new AC(); } catch (e) { return false; }
    master = ctx.createGain(); master.gain.value = 0;
    duckG = ctx.createGain(); duckG.gain.value = 1;
    var comp = ctx.createDynamicsCompressor ? ctx.createDynamicsCompressor() : null;
    master.connect(duckG); if (comp) { duckG.connect(comp); comp.connect(ctx.destination); } else duckG.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
    var d = noiseBuf.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return true;
  }
  function env(g, t, a, peak, dec) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec); }
  function tone(type, f, t, peak, dec, cut) {
    var o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t);
    var node = o; if (cut) { var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = cut; o.connect(lp); node = lp; }
    node.connect(g); g.connect(master); env(g, t, 0.005, peak, dec); o.start(t); o.stop(t + dec + 0.05);
  }
  function kick(t) { var o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12); o.connect(g); g.connect(master); env(g, t, 0.002, 0.9, 0.22); o.start(t); o.stop(t + 0.3); }
  function noise(t, type, f, peak, dec) { var s = ctx.createBufferSource(); s.buffer = noiseBuf; var bq = ctx.createBiquadFilter(); bq.type = type; bq.frequency.value = f; var g = ctx.createGain(); s.connect(bq); bq.connect(g); g.connect(master); env(g, t, 0.001, peak, dec); s.start(t); s.stop(t + dec + 0.05); }
  function schedule(s, t) {
    var bar = Math.floor(s / 16) % 4, i = s % 16, ch = PROG[bar];
    if (i % 4 === 0) kick(t);
    if (i === 4 || i === 12) noise(t, 'bandpass', 1900, 0.35, 0.14);
    if (i % 2 === 1) noise(t, 'highpass', 7500, 0.12, 0.04);
    if (BASS[i]) tone('triangle', hz(ch[0]), t, 0.5, SPB * 1.6, 900);
    if (i === 2 || i === 6 || i === 10 || i === 14) ch[1].forEach(function (m) { tone('sawtooth', hz(m), t, 0.045, SPB * 1.3, 2400); });
    var mel = MEL[(Math.floor(s / 64) % 2 ? (bar + 2) % 4 : bar)][i];
    if (mel) tone('square', hz(mel), t, 0.06, SPB * 1.8, 3200);
  }
  function tick() {
    if (!playing) return;
    while (nextT < ctx.currentTime + 0.12) { schedule(step, nextT); step++; nextT += SPB; }
  }
  function fade(to, sec) { if (!ctx) return; var t = ctx.currentTime; master.gain.cancelScheduledValues(t); master.gain.setValueAtTime(master.gain.value, t); master.gain.linearRampToValueAtTime(to, t + sec); }
  return {
    unlock: function () { if (ensure() && ctx.state === 'suspended') ctx.resume(); },
    start: function () {
      if (!state.settings.music || !ensure()) return;
      if (ctx.state === 'suspended') ctx.resume();
      if (playing) return;
      playing = true; step = 0; nextT = ctx.currentTime + 0.05; fade(0.16, 1.2);
      clearInterval(timer); timer = setInterval(tick, 25); tick();
    },
    stop: function (sec) { if (!ctx || !playing) return; playing = false; clearInterval(timer); fade(0, sec == null ? 0.6 : sec); },
    pause: function () { if (playing) { fade(0, 0.3); playing = false; clearInterval(timer); this.paused = true; } },
    resume: function () { if (this.paused && state.settings.music) { this.paused = false; this.start(); } },
    duck: function (on) { if (!ctx) return; var t = ctx.currentTime; duckG.gain.cancelScheduledValues(t); duckG.gain.setValueAtTime(duckG.gain.value, t); duckG.gain.linearRampToValueAtTime(on ? 0.35 : 1, t + (on ? 0.12 : 0.5)); },
    fanfare: function (big) {
      if (!state.settings.music || !ensure()) return; if (ctx.state === 'suspended') ctx.resume();
      var t = ctx.currentTime + 0.05, notes = big ? [72, 76, 79, 84, 79, 84] : [72, 76, 79, 84];
      master.gain.cancelScheduledValues(t); master.gain.setValueAtTime(Math.max(master.gain.value, 0.16), t);
      notes.forEach(function (m, k) { tone('square', hz(m), t + k * 0.11, 0.12, big && k === notes.length - 1 ? 0.6 : 0.18, 3500); tone('triangle', hz(m - 12), t + k * 0.11, 0.15, 0.2, 1500); });
      if (!playing) setTimeout(function () { if (!playing) fade(0, 0.4); }, notes.length * 110 + 900);
    },
    beep: function () { if (!ensure()) return false; if (ctx.state === 'suspended') ctx.resume(); master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setValueAtTime(0.2, ctx.currentTime); tone('triangle', hz(76), ctx.currentTime + 0.02, 0.4, 0.25); tone('triangle', hz(84), ctx.currentTime + 0.2, 0.4, 0.3); setTimeout(function () { if (!playing) fade(0, 0.3); }, 800); return true; },
    get playing() { return playing; },
    get state() { return ctx ? ctx.state : 'none'; }
  };
})();

// ---------- тренер Пико: что говорить во время зарядки ----------
var COACH = {
  squat: { steps: ['Встань прямо, ноги на ширине плеч.', 'Руки вытяни вперёд, будто держишь руль.', 'Приседай, как будто садишься на стульчик, и вставай.'], nudge: ['Давай присядем! Попа назад, спинка ровная.', 'Я жду приседание! Вниз и вверх.', 'Садимся на невидимый стульчик!'] },
  jack: { steps: ['Встань прямо, руки вдоль тела.', 'Прыжок: ноги в стороны, руки над головой.', 'Прыжок обратно: ноги вместе, руки вниз.'], nudge: ['Прыгаем звёздочкой! Руки вверх, ноги в стороны.', 'Давай, звёздочка, прыжок!'] },
  arms: { steps: ['Встань прямо, руки внизу.', 'Подними прямые руки высоко вверх, к солнышку.', 'И плавно опусти вниз.'], nudge: ['Тянемся к солнышку! Руки вверх.', 'Выше, выше, до самого неба!'] },
  bend: { steps: ['Поставь руки на пояс.', 'Наклонись в одну сторону и вернись. Потом в другую.', 'Ноги и бёдра стоят на месте.'], nudge: ['Наклон в сторону, как деревце на ветру!', 'Качаемся вправо и влево!'] },
  pushup: { steps: ['Встань лицом к устойчивой стене на расстоянии шага.', 'Поставь ладони на стену на ширине плеч, примерно на уровне груди.', 'Сохраняя тело ровным, плавно согни локти и приблизься к стене.', 'Мягко оттолкнись и выпрями руки. Камера должна видеть тебя сбоку целиком.'], nudge: ['Не прогибай поясницу и не торопись.', 'Локти сгибаются плавно, корпус остаётся ровным. Если трудно — подойди ближе к стене.'] },
  twist: { steps: ['Встань устойчиво, ноги на ширине плеч.', 'Плавно поверни плечи вправо, затем вернись в центр.', 'Поверни плечи влево. Таз оставляй на месте, не делай рывков.'], nudge: ['Поворачиваем плечи вправо и влево, спокойно и без спешки.', 'Таз смотрит вперёд, плечи мягко поворачиваются в стороны.'] },
  trunk: { steps: ['Встань устойчиво, ноги на ширине плеч.', 'Мягко наклони корпус вперёд в комфортной амплитуде.', 'Плавно вернись в исходное положение. Не округляй спину и не делай рывков.'], nudge: ['Наклоняйся только настолько, насколько удобно.', 'Держи движение плавным: наклон и спокойное возвращение.'] },
  knees: { steps: ['Шагаем на месте.', 'Поднимай колено высоко, до пояса.', 'Меняй ноги: левая, правая.'], nudge: ['Шагаем! Колени высоко!', 'Маршируем, как на параде!'] },
  toes: { steps: ['Встань прямо, ноги вместе.', 'Медленно наклонись и потянись руками к носочкам.', 'Колени держи прямыми, потом выпрямись.'], nudge: ['Тянемся к носочкам! Медленно вниз.', 'Достань до пальчиков на ногах!'] },
  punch: { steps: ['Встань устойчиво, кулачки у груди.', 'По очереди выпрямляй руку в сторону, на уровне плеча.', 'Левой, правой, как настоящий боксёр!'] , nudge: ['Удар в сторону! Рука прямая.', 'Бах! Бах! Работают кулачки!'] },
  heron: { steps: ['Встань прямо, руки на пояс или в стороны.', 'Подними одну ногу и согни её в колене.', 'Держи равновесие и смотри в одну точку.'], nudge: ['Подними одну ногу и замри, как цапля!'], hold: ['Отлично стоишь!', 'Ты как настоящая цапля!', 'Смотри в одну точку, так легче.'] },
  plane: { steps: ['Встань прямо.', 'Раскинь руки в стороны на уровне плеч, как крылья.', 'Держи их ровно и не опускай.'], nudge: ['Раскрываем крылья! Руки в стороны.'], hold: ['Летим! Крылья ровно.', 'Ты настоящий самолёт!', 'Держим, держим!'] }
};
var CHEERS = ['Отлично!', 'Так держать!', 'Супер!', 'Здорово получается!', 'Вот это энергия!', 'Ты заряжаешься!', 'Красота!', 'Молодец!'];
var RESTS = ['Отдохни, сделай глубокий вдох... и выдох.', 'Встряхни ручками и ножками.', 'Попей водички, если хочется.', 'Улыбнись! Ты уже молодец.'];
function pick(a, k) { return a[Math.abs(k || Math.floor(Math.random() * 1000)) % a.length]; }
function coachName() { return state.profile ? state.profile.name : ''; }
function coachIntro(ex, target, isFirst, onReady) {
  var co = COACH[ex.kind] || { steps: [ex.cue] };
  var my = S;
  if (isFirst) say('Привет, ' + coachName() + '! Я Пико, твой тренер. Сегодня ' + S.prog.exercises.length + ' ' + plural(S.prog.exercises.length, 'упражнение', 'упражнения', 'упражнений') + '. Поехали!', { prio: 3 });
  say('Упражнение ' + ex.name + '.', { prio: 3 });
  co.steps.forEach(function (st) { say(st, { prio: 3 }); });
  say(ex.unit === 'сек' ? 'Держим ' + target + ' ' + plural(target, 'секунду', 'секунды', 'секунд') + '.' : 'Сделаем ' + target + ' ' + plural(target, 'раз', 'раза', 'раз') + '.', { prio: 3, onend: function () { if (S === my) onReady(); } });
}
function coachRep() {
  var ex = S.ex, n = S.n, left = S.target - n, name = coachName();
  if (ex.unit === 'сек') {
    var hold = (COACH[ex.kind] || {}).hold || ['Держим!'];
    if (left === 5) say('Ещё пять секунд!', { prio: 2 });
    else if (left > 0 && left <= 3) say(String(left), { prio: 1 });
    else if (n % 4 === 0) say(pick(hold, n / 4), { prio: 2 });
    return;
  }
  var half = Math.ceil(S.target / 2);
  if (left === 1) say('Последний! Давай!', { prio: 2 });
  else if (left === 2 || left === 3) say('Осталось ' + left + '!', { prio: 2 });
  else if (n === half && S.target >= 6) say('Половина позади! ' + pick(CHEERS, n), { prio: 2 });
  else if (n % 4 === 0) say(pick(CHEERS, n) + (n % 8 === 0 && name ? ' ' + name + ', ты супер!' : ''), { prio: 2 });
  else say(String(n), { prio: 1 });
}
function coachNudge(t) {
  // если повторов давно нет, подсказываем, что делать
  if (S.phase !== 'go' || S.paused || (S.status !== 'ok' && !S.noCam)) return;
  var last = S.lastRepAt || S.exStart;
  if (t - last < 7000 || t - (S.lastNudge || 0) < 9000) return;
  S.lastNudge = t; S.nudgeK = (S.nudgeK || 0) + 1;
  var co = COACH[S.ex.kind] || { nudge: [S.ex.cue], steps: [] };
  var pool = co.nudge.concat(co.steps);
  say(pool[S.nudgeK % pool.length], { prio: 2 });
}
function coachDone(timeout, isLast) {
  if (timeout) say('Время вышло, но ты старался! Идём дальше.', { prio: 3, mood: 'happy' });
  else say(pick(['Упражнение выполнено!', 'Готово! Ты справился!', 'Есть! Отлично!'], S.idx) + ' ' + (isLast ? '' : pick(RESTS, S.idx)), { prio: 3, mood: 'happy' });
}

var toastT = 0;
function toast(msg) { var old = $('.toast'); if (old) old.remove(); var el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status'); el.textContent = msg; document.body.appendChild(el); clearTimeout(toastT); toastT = setTimeout(function () { el.remove(); }, 2800); }

// ---------- render ----------
function pendingCount() { return state.taskLogs.filter(function (l) { return l.status === 'pending'; }).length + state.requests.filter(function (r) { return r.status === 'pending'; }).length; }
var TABS = [['home', 'home', 'Главная'], ['rewards', 'award', 'Награды'], ['workout', 'run', 'Зарядка'], ['deeds', 'thumb', 'Дела'], ['creative', 'flower', 'Творчество'], ['menu', 'grid', 'Меню']];
function render() {
  var main = $('#main'), tabs = $('#tabs');
  if (S && ui.screen === 'session') return;
  var html, light = true;
  if (!state.profile) { html = vOnboarding(); tabs.hidden = true; light = ui.ob !== 0; }
  else if (ui.splash) { html = vSplash('splash-go'); tabs.hidden = true; light = false; }
  else if (ui.screen === 'result') { html = vResult(); tabs.hidden = true; }
  else if (ui.screen === 'prep') { html = vPrep(); tabs.hidden = true; light = false; }
  else if (ui.screen === 'champion') { html = vChampion(); tabs.hidden = true; light = true; ensureAvatarModule(); }
  else if (ui.screen === 'parent') { html = parentOpen() ? vParent() : vPin(); tabs.hidden = true; }
  else {
    tabs.hidden = false;
    html = ui.tab === 'home' ? vHome() : ui.tab === 'rewards' ? vRewards() : ui.tab === 'workout' ? vWorkout() : ui.tab === 'deeds' ? vDeeds() : ui.tab === 'creative' ? vColoring() : vMenu();
  }
  main.innerHTML = html;
  main.className = (light ? 'paper' : 'dark') + (tabs.hidden ? ' notabs' : '');
  main.scrollTop = 0;
  var pc = pendingCount();
  tabs.innerHTML = '<div class="tabbar">' + TABS.map(function (t) {
    var on = ui.tab === t[0];
    return '<button class="tab' + (on ? ' on' : '') + '" data-act="tab" data-arg="' + t[0] + '" aria-label="' + t[2] + '"' + (on ? ' aria-current="page"' : '') + '>' + IC[t[1]] + (on ? '<span>' + t[2] + '</span>' : '') + (t[0] === 'menu' && pc ? '<em class="badge">' + pc + '</em>' : '') + '</button>';
  }).join('') + '</div>';
  setPiko(pikoMood === 'speaking' ? 'idle' : pikoMood);
  if (ui.screen === 'champion') { initChampionRoutinePreview(); }
}
function hdr(inner, opts) {
  opts = opts || {};
  return '<header class="hdr' + (opts.tall ? ' tall' : '') + '"><div class="who">' + avatar(56) + '<div class="nm"><b>' + esc(state.profile.name) + '</b><span>' + (opts.sub || (state.profile.age + ' ' + plural(state.profile.age, 'год', 'года', 'лет'))) + '</span></div><div class="coins">' + coin('h', state.hearts) + coin('b', state.lightning) + '</div></div>' + (inner || '') + '</header>';
}
function bigBtn(label, act, arg, dark) { return '<button class="cta' + (dark === false ? ' light' : '') + '" data-act="' + act + '"' + (arg ? ' data-arg="' + arg + '"' : '') + '><span class="cta-l">' + label + '</span><span class="cta-r">' + IC.play + '</span></button>'; }
function sectionT(t, extra) { return '<div class="st-row"><h2 class="sec">' + t + '</h2>' + (extra || '') + '</div>'; }

// ---------- onboarding ----------
function stepDots(n) { var s = ''; for (var i = 1; i <= 3; i++) s += '<i class="' + (i === n ? 'on' : '') + '"></i>'; return '<div class="dots-step">' + s + '</div>'; }
function vOnboarding() {
  if (ui.ob === 0) return vSplash('ob-next');
  if (ui.ob === 1) {
    var ages = ''; for (var a = 4; a <= 17; a++) ages += '<button data-act="ob-age" data-arg="' + a + '" aria-pressed="' + (ui.obAge === a) + '">' + a + '</button>';
    return '<div class="ob"><div class="ob-top">' + logo('sm') + stepDots(1) + '</div><div class="stack g24"><h1>Как тебя зовут?</h1>' +
      '<label class="field">Имя или прозвище<input type="text" id="obName" maxlength="24" autocomplete="off" value="' + esc(ui.obName) + '" placeholder="Например, Катенька"></label>' +
      '<div class="stack g12"><span class="eyebrow">Сколько тебе лет</span><div class="age">' + ages + '</div><p class="hint">По возрасту Пико подберёт, сколько повторов делать.</p></div>' +
      skinPicker(ui.obSkin || (ui.obAge >= 11 ? 'blue' : 'green'), 'ob-skin') + '</div>' +
      '<button class="btn-green" data-act="ob-name">Дальше</button></div>';
  }
  if (ui.ob === 2) return '<div class="ob"><div class="ob-top"><button class="icon-btn" data-act="ob-back" aria-label="Назад">' + IC.back + '</button>' + stepDots(3) + '</div><div class="stack g24"><div class="stack g8"><span class="eyebrow">Для родителя</span><h1>Согласие на камеру</h1></div>' +
    '<div class="card stack g12"><p>Камера нужна только во время зарядки: распознавание позы работает прямо на устройстве. Кадры не записываются и не покидают телефон. Микрофон не используется.</p><p class="hint">Имя, возраст и баланс хранятся только в этом браузере. Если модель распознавания не встроена в установку, при первой зарядке она скачивается с публичного сервера (jsDelivr, Google): сервер видит только технические данные запроса, например IP-адрес.</p></div>' +
    '<label class="check"><input type="checkbox" id="obConsent"' + (ui.obConsent ? ' checked' : '') + '><span>Я родитель или законный представитель и даю согласие на использование камеры и хранение данных на этом устройстве.</span></label>' +
    '<a class="link" href="#" data-act="ob-privacy">Политика конфиденциальности</a></div>' +
    '<button class="btn-green wide" data-act="ob-consent">Согласен, начать</button></div>';
  return '<div class="ob"><div class="ob-top"><button class="icon-btn" data-act="ob-back" aria-label="Назад">' + IC.back + '</button>' + stepDots(2) + '</div><div class="stack g24"><div class="stack g8"><span class="eyebrow">Дальше только для взрослого</span><h1>' + (ui.pinMode === 'obv' ? 'Введите PIN родителя' : ui.pinMode === 'ob2' ? 'Повторите PIN' : 'Придумайте PIN') + '</h1>' +
    '<p class="hint">Позови маму, папу или другого взрослого. PIN из 4 цифр нужен, чтобы подтверждать дела и награды и менять настройки. Не показывайте его ребёнку.</p></div>' + pinPad() + '</div><div></div></div>';
}
function vSplash(act) { return '<div class="splash"><div class="splash-c">' + logo('xl') + '<p class="tag">Заряди себя, семью, страну!</p></div><div class="splash-b"><button class="btn-dark" data-act="' + act + '">Начать</button><p class="fine">Видео не записывается и никуда не отправляется</p><a class="creator-credit" href="mailto:Pavel.afanasyev@inbox.ru" aria-label="Связаться с разработчиком"><img src="../pavel-afanasev-logo.svg" alt="Pavel Afanasev"><span>Разработчик · Pavel Afanasev</span></a></div></div>'; }
function skinPicker(cur, act) {
  return '<div class="stack g12"><span class="eyebrow">Выбери Пико</span><div class="skins">' + ['green', 'blue'].map(function (k) {
    return '<button class="skin" data-act="' + act + '" data-arg="' + k + '" aria-pressed="' + (cur === k) + '">' + piko(cur === k ? 'happy' : 'idle', 84, false, k) + '<b>' + SKINS[k].name + '</b></button>';
  }).join('') + '</div></div>';
}

// ---------- home ----------
function greeting() {
  var h = new Date().getHours(), n = esc(state.profile.name);
  var today = state.sessions.some(function (x) { return C.dayKey(x.at) === C.dayKey() && x.reps > 0; });
  if (today) return 'Сегодня ты уже зарядился, ' + n + '! Можно ещё раз или загляни в Дела.';
  if (h < 12) return 'Доброе утро, ' + n + '! Самое время для зарядки.';
  if (h < 18) return 'Привет, ' + n + '! Немного движения, и голова снова свежая.';
  return 'Добрый вечер, ' + n + '! Лёгкая разминка перед сном?';
}
function recProgram() { return state.profile.age <= 7 ? 'easy' : 'morning'; }
function goalCard() {
  var goal = state.goals.find(function (g) { return g.id === state.selectedGoalId; });
  if (!goal) return '<button class="card goal empty-goal" data-act="tab" data-arg="rewards"><b>Цель не выбрана</b><span class="hint">Выбери, на что копить Сердца</span></button>';
  var p = Math.min(1, state.hearts / goal.price);
  return '<div class="card goal"><div class="row between"><b>' + esc(goal.title) + '</b><span class="num gprice">' + Math.min(state.hearts, goal.price) + ' <i>/ ' + goal.price + '</i> ' + IC.hheart.replace('<svg', '<svg class="mini red"') + '</span></div><div class="pbar"><i style="width:' + (p * 100) + '%"></i></div><span class="hint">' + (p >= 1 ? 'Можно просить у родителя!' : 'Осталось ' + (goal.price - state.hearts) + ' ' + plural(goal.price - state.hearts, 'Сердце', 'Сердца', 'Сердец')) + '</span></div>';
}
function vHome() {
  var streak = C.workoutStreak(state);
  var deeds = state.tasks.filter(function (t) { return t.category === 'deed'; }).length, habits = state.tasks.filter(function (t) { return t.category === 'habit'; }).length;
  var last = state.sessions.slice(0, 2);
  return hdr(bigBtn('Сделать зарядку', 'prep', recProgram())) +
    '<div class="page">' +
    '<div class="say-card">' + piko('idle', 64, true) + '<p data-sub aria-live="polite">' + greeting() + '</p></div>' +
    sectionT('Копилка', streak ? '<span class="streak">🔥 ' + streak + ' ' + plural(streak, 'день', 'дня', 'дней') + ' подряд</span>' : '') +
    '<div class="duo">' +
    '<button class="tile lg" data-act="tab" data-arg="rewards"><span class="ti">' + IC.hheart + '</span><b>В Копилке Сердец</b><span>' + state.piggy + ' ' + plural(state.piggy, 'Сердце', 'Сердца', 'Сердец') + '</span></button>' +
    '<button class="tile lg" data-act="tab" data-arg="rewards"><span class="ti">' + IC.hbolt + '</span><b>Молнии</b><span>' + state.lightning + ' ' + plural(state.lightning, 'Молния', 'Молнии', 'Молний') + '</span></button></div>' +
    sectionT('Вознаграждение') +
    '<div class="chain"><div class="card pad0"><button class="btn-green wide" data-act="tab" data-arg="rewards">Выбрать вознаграждение</button><p class="hint in">Тут ты можешь выбрать, на что потратить заработанные Сердца и Молнии</p></div>' + goalCard() + '</div>' +
    sectionT('Хочу помочь другим') +
    '<div class="duo">' +
    '<button class="tile dg" data-act="deeds-cat" data-arg="deed"><span class="ti">' + IC.flower + '</span><b>Добрые дела</b><span>' + deeds + ' ' + plural(deeds, 'доброе дело', 'добрых дела', 'добрых дел') + '</span></button>' +
    '<button class="tile dg" data-act="deeds-cat" data-arg="habit"><span class="ti">' + IC.hands + '</span><b>Полезные привычки</b><span>' + habits + ' ' + plural(habits, 'привычка', 'привычки', 'привычек') + '</span></button></div>' +
    (last.length ? sectionT('Последние зарядки') + '<div class="card list">' + last.map(sessRow).join('') + '</div>' : '') +
    '</div>';
}
function sessRow(x) { return '<div class="item"><div class="grow"><b>' + esc(x.program) + '</b><div class="hint">' + fmtTime(x.at) + ' · ' + x.reps + ' ' + plural(x.reps, 'повтор', 'повтора', 'повторов') + ' · техника ' + x.accuracy + '%</div></div><span class="plus">+' + x.hearts + ' ' + IC.hheart.replace('<svg', '<svg class="mini red"') + '</span></div>'; }

// ---------- workout tab ----------
function vWorkout() {
  var age = state.profile.age, rec = recProgram();
  var progs = C.PROGRAMS.slice().sort(function (a, b) { return (b.id === rec) - (a.id === rec); });
  var champion = featuredChampion();
  var championCard = champion ? '<button class="card prog champion-prog" data-act="champion-open"><span class="pnum champion-star" aria-hidden="true">★</span><div class="pbody"><b class="ptitle">Зарядка чемпионов</b><span class="hint">Первый участник — ' + esc(champion.name) + '</span><span class="hint">' + esc(champion.description) + '</span><div class="chips"><span class="chip">Полный комплекс</span><span class="chip">Тренировка с Пико</span></div></div><span class="pgo">' + IC.play + '</span></button>' : '';
  return hdr('<h1 class="hdr-t">Зарядка</h1><p class="hdr-s">Выбери программу. Пико посчитает повторы и подскажет технику.</p>') + '<div class="page">' + championCard +
    progs.map(function (p, i) {
      var secs = p.exercises.reduce(function (a, k) { var e = C.exerciseForAge ? C.exerciseForAge(k, age) : C.EXERCISES[k]; return a + (e.unit === 'сек' ? C.targetFor(e, age) : C.targetFor(e, age) * 2.2) + 8; }, 0);
      var mins = Math.max(2, Math.round(secs / 60));
      return '<button class="card prog" data-act="prep" data-arg="' + p.id + '"><span class="pnum">' + p.exercises.length + '</span><div class="pbody"><b class="ptitle">' + esc(p.name) + (i === 0 ? ' <em class="tagp">для тебя</em>' : '') + '</b><span class="hint">' + esc(p.description) + ' · ~' + mins + ' мин</span><div class="chips">' +
        p.exercises.slice(0, 4).map(function (k) { var ex = C.exerciseForAge ? C.exerciseForAge(k, age) : C.EXERCISES[k]; return '<span class="chip">' + esc(ex.name) + '</span>'; }).join('') + (p.exercises.length > 4 ? '<span class="chip">+' + (p.exercises.length - 4) + '</span>' : '') + '</div></div><span class="pgo">' + IC.play + '</span></button>';
    }).join('') + '</div>';
}

var avatarModuleRequested = false;
function ensureAvatarModule() {
  if (window.YZChampionAvatar) { window.YZChampionAvatar.refresh(); return; }
  if (avatarModuleRequested) return;
  avatarModuleRequested = true;
  window.__YZ_AVATAR_BASE = 'assets/champions/gurny/';
  var s = document.createElement('script');
  s.src = 'assets/champions/avatar-stage.js';
  s.defer = true;
  s.onerror = function () {
    var st = document.getElementById('championAvatarStatus');
    if (st) st.textContent = '3D-аватар недоступен: показываем фотографию чемпиона.';
  };
  document.head.appendChild(s);
}
function setAvatarTalking(on) {
  try { if (window.YZChampionAvatar) window.YZChampionAvatar.setTalking(null, !!on); } catch (e) {}
}
function setAvatarPose(kind) {
  try { if (window.YZChampionAvatar) window.YZChampionAvatar.setPose(null, kind || 'idle'); } catch (e) {}
}
function featuredChampion() {
  var catalog = window.YZChampions;
  return catalog && Array.isArray(catalog.champions) ? (catalog.champions.find(function (x) { return x.id === 'vladimir-gurny'; }) || null) : null;
}

function vChampion() {
  var c = featuredChampion();
  if (!c) return hdr('<h1 class="hdr-t">Зарядка чемпионов</h1>') + '<div class="page"><div class="card">Каталог чемпионов пока недоступен.</div><button class="btn-green wide" data-act="champion-back">Назад к программам</button></div>';
  var honors = (c.achievements || []).map(function (a) {
    return '<div class="item champion-award"><span class="ico-g" aria-hidden="true">★</span><div class="grow"><b>' + esc(a.title) + '</b><div class="hint">' + esc(a.detail) + '</div><a class="champion-source" href="' + esc(a.sourceUrl) + '" target="_blank" rel="noopener noreferrer">Источник: ' + esc(a.sourceTitle) + '</a></div></div>';
  }).join('');
  var sources = (c.sources || []).map(function (a) { return '<a href="' + esc(a.url) + '" target="_blank" rel="noopener noreferrer">' + esc(a.title) + '</a>'; }).join(' · ');
  return hdr('<button class="champion-back" data-act="champion-back">' + IC.back + '<span>Назад к программам</span></button><h1 class="hdr-t">Зарядка чемпионов</h1><p class="hdr-s">Один полный комплекс: Пико последовательно считает движения в одной тренировке.</p>') +
    '<div class="page champion-page">' +
    '<div class="card champion-intro"><div class="champion-profile"><img class="champion-portrait" src="assets/champions/gurny/portrait-320.jpg" alt="Владимир Борисович Гурный в спортивной форме" width="144" height="216" loading="lazy"><div class="champion-profile-copy"><span class="eyebrow">Первый участник коллекции</span><h2>' + esc(c.name) + '</h2><p>' + esc(c.description) + '</p><div class="chips"><span class="chip">' + esc(c.category) + '</span><span class="chip">' + esc(c.sport) + '</span></div></div></div></div>' +
    '<div class="card champion-avatar-card" id="championAvatarCard">' +
    '<div class="champion-avatar-head"><span class="eyebrow">Цифровой аватар</span><h2 class="champion-heading">Владимир Гурный в 3D</h2><p class="hint">Стилизованная 3D-модель, созданная по фотографиям чемпиона. Это не фотография: аватар показывает движения комплекса и подсказки по технике.</p></div>' +
    '<div class="champion-avatar-stage">' +
    '<canvas class="champion-avatar-canvas" data-champion-avatar data-avatar-view="portrait" data-avatar-interactive="true" data-status="championAvatarStatus" role="img" aria-label="Цифровой аватар Владимира Гурного — стилизованная 3D-модель"></canvas>' +
    '<img class="champion-avatar-photo" src="assets/champions/gurny/portrait.jpg" alt="Владимир Борисович Гурный, фотография" loading="lazy" width="512" height="778">' +
    '</div>' +
    '<p class="hint champion-avatar-status" id="championAvatarStatus" role="status" aria-live="polite">Загружаем цифровой аватар…</p>' +
    '<div class="champion-avatar-actions"><button class="btn-green wide" data-act="avatar-toggle">Показать фотографию</button></div>' +
    '</div>' +
        '<div class="card"><h2 class="champion-heading">Спортивные достижения</h2><div class="champion-awards">' + honors + '</div></div>' +
    '<div class="card champion-exercises"><span class="eyebrow">Полный комплекс</span><h2>«' + esc(c.exerciseLibrary.title) + '»</h2><p>Посмотри зарядку целиком с тренером и помощницей, затем выполни весь комплекс в одной тренировке. Пико ведёт занятие по последовательности движений и собирает повторения в общем результате.</p>' +
     '<section class="champion-routine" id="championRoutinePanel" aria-labelledby="championRoutineTitle"><span class="eyebrow">Полный комплекс перед стартом</span><h3 id="championRoutineTitle">Сначала посмотри зарядку целиком</h3><p>Тренер показывает комплекс движений вместе с помощницей. Посмотри весь ролик или пропусти просмотр и сразу начни единую тренировку.</p><video id="championRoutineVideo" controls playsinline preload="metadata" aria-label="Полный комплекс упражнений с тренером и помощницей"></video><p id="championRoutineStatus" class="hint" role="status">Подключаю полный комплекс…</p><button class="btn-green wide champion-skip" type="button" data-act="champion-routine-skip">Пропустить просмотр</button></section>' +
     '<div class="champion-actions"><button class="btn-green wide" data-act="champion-start">Начать полный комплекс</button></div><p class="hint champion-limitation">Выполняй движения в показанной последовательности и оставайся в кадре — Пико будет вести счёт во время тренировки.</p></div>' +
    '<div class="card champion-sources"><h2 class="champion-heading">Источники биографии</h2><p>' + sources + '</p></div>' +
    '</div>';
}


// ---------- Champion reference video ----------
function initChampionRoutinePreview() {
  var video = $('#championRoutineVideo'), status = $('#championRoutineStatus');
  var c = featuredChampion();
  var filename = c && c.exerciseLibrary && c.exerciseLibrary.routineVideo;
  if (!video || !filename || video.dataset.initialized === 'true') return;
  video.dataset.initialized = 'true';
  var url = new URL('/api/champion-video', location.origin);
  url.searchParams.set('file', filename);
  video.onloadedmetadata = function () { if (status) status.textContent = 'Полный комплекс готов к просмотру.'; };
  video.onerror = function () { if (status) status.textContent = 'Общий ролик временно недоступен. Можно начать зарядку без видео; Пико будет считать движения по камере.'; };
  video.src = url.href;
  video.load();
}
function startChampionWorkout() {
  var c = featuredChampion();
  var movements = c && c.exerciseLibrary && c.exerciseLibrary.movements || [];
  if (!movements.length) { toast('В полном комплексе пока нет размеченных движений'); return; }
  if (!c.exerciseLibrary.routineVideo) { toast('Не задано видео полного комплекса'); return; }
  var preview = $('#championRoutineVideo'); if (preview) preview.pause();
  var routine = movements.map(function (clip, index) { return Object.assign({}, clip, { catalogIndex: index }); });
  for (var i = 0; i < routine.length; i++) {
    var clip = routine[i], ex = clip && C.EXERCISES[clip.kind];
    var detector = clip && clip.kind ? YZ.createDetector(clip.kind) : null;
    if (!ex || !detector || !detector.supported) {
      toast('Полный комплекс пока не готов: для движения «' + (clip && clip.title || 'без названия') + '» нет поддерживаемого счётчика Пико.');
      return;
    }
  }
  var pid = 'champion-full-routine';
  var prog = C.PROGRAMS.find(function (p) { return p.id === pid; });
  if (!prog) { prog = { id: pid, name: 'Зарядка чемпионов · полный комплекс', description: 'Все размеченные движения проходят последовательно в одной сессии.', exercises: [] }; C.PROGRAMS.push(prog); }
  prog.name = 'Зарядка чемпионов · полный комплекс';
  prog.description = 'Все размеченные движения проходят последовательно в одной сессии.';
  prog.exercises = routine.map(function (clip) { return clip.kind; });
  ui.championRoutine = true;
  ui.championRoutineMovements = routine;
  // Full workout video is previewed once before the session. Do not replay/swap reference clips during live counting.
  ui.championClipFilename = '';
  ui.championVideoUrl = '';
  ui.championVideoName = '';
  hush();
  startSession(pid);
}
// ---------- prep (инструкция перед зарядкой) ----------
function vPrep() {
  var p = C.PROGRAMS.find(function (x) { return x.id === ui.prepProg; }) || C.PROGRAMS[0];
  var tips = ['Поставь телефон <b>вертикально</b> на уровне пояса, экраном к себе.', 'Встань <b>лицом к камере</b>, анфас.', 'Отойди на 2–3 шага: <b>от головы до ног</b> ты должен быть в кадре.', 'Разведи руки в стороны: они тоже <b>не должны выходить</b> за экран.', 'В кадре только <b>один спортсмен</b>, а в комнате светло.'];
  return '<div class="prep"><button class="round-back" data-act="prep-back" aria-label="Назад">' + IC.back + '</button>' +
    '<h1>Прежде чем начать зарядку, нужно правильно поставить телефон и встать перед камерой.</h1>' +
    '<ol class="tips">' + tips.map(function (t) { return '<li>' + t + '</li>'; }).join('') + '</ol>' +
    '<div class="phone"><div class="notch"></div><div class="phone-in">' + piko('happy', 150, true) + '<div class="arms"></div></div><div class="phone-b"><span class="pbtn">' + IC.pause + '</span><b class="num">' + esc(p.name) + '</b></div></div>' +
    '<button class="sound-chip" data-act="sound-test">' + IC.speak + '<span>Проверить звук</span></button><p class="hint prep-info" id="soundInfo" aria-live="polite"></p>' +
    bigBtn('Начать зарядку', 'start', p.id, false) + '</div>';
}

// ---------- rewards ----------
function statusPill(s) { return s === 'pending' ? '<span class="pill wait">ждёт</span>' : s === 'approved' ? '<span class="pill ok">одобрено</span>' : '<span class="pill no">отклонено</span>'; }
function vRewards() {
  var pend = function (gid) { return state.requests.some(function (r) { return r.kind === 'reward' && r.goalId === gid && r.status === 'pending'; }); };
  var wPend = state.requests.some(function (r) { return r.kind === 'withdraw' && r.status === 'pending'; });
  var next = state.lastInterestAt ? state.lastInterestAt + C.WEEK : Date.now() + C.WEEK;
  var interest = Math.round(state.piggy * state.settings.interestPercent / 100);
  var reqs = state.requests.slice(0, 6);
  return hdr('<h1 class="hdr-t">Награды</h1><p class="hdr-s">Сердца приходят за зарядку и дела. ' + state.settings.piggyPercent + '% каждой награды само уходит в Копилку.</p>') + '<div class="page">' +
    sectionT('Цели') + '<div class="chain">' +
    (state.goals.length ? state.goals.map(function (g) {
      var sel = state.selectedGoalId === g.id, can = state.hearts - C.reservedHearts(state) >= g.price, p = pend(g.id), pr = Math.min(1, state.hearts / g.price);
      return '<div class="card goal' + (sel ? ' sel' : '') + '"><div class="row between"><b>' + esc(g.title) + '</b><span class="num gprice">' + Math.min(state.hearts, g.price) + ' <i>/ ' + g.price + '</i> ' + IC.hheart.replace('<svg', '<svg class="mini red"') + '</span></div><div class="pbar"><i style="width:' + pr * 100 + '%"></i></div><div class="row between">' + (sel ? '<span class="pill ok">моя цель</span>' : '<span></span>') +
        (p ? '<span class="pill wait">ждёт родителя</span>' : can ? '<button class="btn-green sm" data-act="ask-reward" data-arg="' + esc(g.id) + '">Попросить</button>' : sel ? '' : '<button class="btn-soft sm" data-act="select-goal" data-arg="' + esc(g.id) + '">Копить на это</button>') + '</div></div>';
    }).join('') : '<div class="card"><p class="hint">Родитель пока не добавил цели.</p></div>') + '</div>' +
    sectionT('Копилка') +
    '<div class="card stack g12"><div class="row"><span class="ico-tile">' + IC.heart + '</span><div class="grow"><b class="big-n num">' + state.piggy + '</b><div class="hint">' + plural(state.piggy, 'Сердце', 'Сердца', 'Сердец') + ' в Копилке</div></div></div><p class="hint">Каждую неделю Копилка начисляет ' + state.settings.interestPercent + '% от суммы в виде Молний. Следующее начисление ' + fmtDate(next) + (interest ? ': примерно +' + interest + ' ⚡' : '') + '.</p>' +
    (wPend ? '<span class="pill wait">Запрос на вывод ждёт родителя</span>' : state.piggy > 0 ? '<div class="row"><input type="number" id="wAmt" min="1" max="' + state.piggy + '" value="' + state.piggy + '" class="num-in"><button class="btn-green sm grow" data-act="ask-withdraw">Попросить вывести</button></div>' : '') + '</div>' +
    '<div class="card stack g12"><div class="row"><span class="ico-tile">' + IC.bolt + '</span><div class="grow"><b class="big-n num">' + state.lightning + '</b><div class="hint">' + plural(state.lightning, 'Молния', 'Молнии', 'Молний') + '. 1 Молния = ' + state.settings.exchangeRate + ' ♥</div></div></div>' +
    (state.lightning > 0 ? '<p class="hint"><b>Что с ними сделать:</b></p><div class="row"><button class="btn-green sm grow" data-act="bolt-hearts">Обменять на Сердца</button><button class="btn-soft sm grow" data-act="bolt-piggy">В Копилку</button></div>' : '<p class="hint">Молнии начисляются за Сердца в Копилке.</p>') + '</div>' +
    (reqs.length ? sectionT('Мои запросы') + '<div class="card list">' + reqs.map(function (r) { return '<div class="item"><div class="grow"><b>' + esc(r.title) + '</b><div class="hint">' + fmtTime(r.at) + ' · ' + r.amount + ' ♥</div></div>' + statusPill(r.status) + '</div>'; }).join('') + '</div>' : '') + '</div>';
}

// ---------- deeds ----------
var CATS = { deed: 'Добрые дела', habit: 'Привычки', study: 'Учёба', creativity: 'Творчество' };
function vDeeds() {
  var list = state.tasks.filter(function (t) { return t.category === ui.deedCat; });
  return hdr('<h1 class="hdr-t">Дела</h1><p class="hdr-s">Отметь, что сделал сегодня. Родитель подтвердит, и Сердца придут на баланс.</p>') + '<div class="page">' +
    '<div class="seg" role="group">' + Object.keys(CATS).map(function (k) { return '<button data-act="cat" data-arg="' + k + '" aria-pressed="' + (ui.deedCat === k) + '">' + CATS[k] + '</button>'; }).join('') + '</div>' +
    (list.length ? '<div class="card list">' + list.map(function (t) {
      var log = C.todayLog(state, t.id), st = t.category === 'habit' ? C.habitStreak(state, t.id) : 0;
      return '<div class="item"><div class="grow"><b>' + esc(t.title) + '</b><div class="hint">+' + t.hearts + ' ♥' + (st ? ' · ' + st + ' ' + plural(st, 'день', 'дня', 'дней') + ' подряд' : '') + '</div></div>' +
        (log ? statusPill(log.status) : '<button class="btn-green sm" data-act="done-task" data-arg="' + esc(t.id) + '">Сделал!</button>') + '</div>';
    }).join('') + '</div>' : '<div class="card"><p class="hint">В этой категории пока пусто. Родитель может добавить свои дела.</p></div>') + '</div>';
}

function activeColorBand() {
  var lib=window.YZColoring, saved=''; if(!lib) return null;
  try { saved=localStorage.getItem('yz_coloring_active_band')||''; } catch(e) {}
  return lib.BANDS.find(function(b){return b.id===saved;}) || lib.bandForAge(state.profile.age);
}
function vColoring() {
  var lib=window.YZColoring; if(!lib) return hdr('<h1 class="hdr-t">Творчество</h1>')+'<div class="page"><div class="card">Библиотека заданий загружается.</div></div>';
  var band=activeColorBand(), key='yz_coloring_batch_'+band.id, batch=Math.max(0,+(localStorage.getItem(key)||0));
  var items=lib.items(band,batch), done=lib.completed(items), cats=band.cats;
  if(!ui.coloringCat||cats.indexOf(ui.coloringCat)<0) ui.coloringCat=cats[0];
  var filtered=items.filter(function(x){return x.category===ui.coloringCat;}), bandIndex=lib.BANDS.indexOf(band), next=lib.BANDS[bandIndex+1], visibleBands=lib.BANDS.slice(0,bandIndex+1);
  var progress=lib.progress();
  var cards=filtered.map(function(x){var yes=!!progress[x.id];return '<article class="card stack g8"><b>'+esc(x.title)+'</b><span class="hint">'+esc(x.category)+'</span><div style="background:#fff;border:1px solid #ddd;border-radius:12px;padding:8px">'+x.svg+'</div><button class="'+(yes?'btn-soft':'btn-green')+' sm wide" data-act="coloring-done" data-arg="'+esc(x.id)+'">'+(yes?'Выполнено ✓':'Отметить выполненным')+'</button></article>';}).join('');
  return hdr('<h1 class="hdr-t">Раскраски и задания</h1><p class="hdr-s">Набор для '+esc(band.label)+'. Выполнено '+done+' из 100.</p>')+
  '<div class="page stack g16"><div class="card stack g8"><div class="row between"><b>Набор '+(batch+1)+'</b><b class="num">'+done+'%</b></div><div style="height:9px;background:#e8eee8;border-radius:9px;overflow:hidden"><i style="display:block;width:'+done+'%;height:100%;background:#3a9c39"></i></div><span class="hint">Следующая сотня откроется после выполнения всех 100 заданий.</span></div>'+
  '<div class="seg" style="overflow:auto">'+visibleBands.map(function(b){return '<button data-act="coloring-select-age" data-arg="'+b.id+'" aria-pressed="'+(band.id===b.id)+'">'+esc(b.label)+'</button>';}).join('')+'</div>'+
  '<div class="seg" style="overflow:auto">'+cats.map(function(c){return '<button data-act="coloring-category" data-arg="'+esc(c)+'" aria-pressed="'+(ui.coloringCat===c)+'">'+esc(c)+'</button>';}).join('')+'</div>'+
  '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:12px">'+(cards||'<div class="card">Нет заданий в этой категории.</div>')+'</div>'+
  (done===100?'<div class="card stack g8"><b>Набор завершён</b><button class="btn-green wide" data-act="coloring-next-batch">Открыть следующую сотню</button></div>':'')+
  (next?'<div class="card stack g8"><b>Следующий возраст: '+esc(next.label)+'</b><p class="hint">Можно подключить следующий возрастной набор отдельно. Алфавит есть только в наборе 6–7 лет.</p><button class="btn-soft wide" data-act="coloring-next-age" data-arg="'+next.id+'">Добавить следующий возраст</button></div>':'')+
  '<p class="hint">Материалы можно раскрашивать на экране или распечатать через меню печати. Прогресс сохраняется на устройстве.</p></div>';
}
// ---------- menu ----------
function vMenu() {
  if (ui.menuView === 'history') return subPage('Баланс', '<div class="duo"><div class="tile lg"><span class="ti">' + IC.hheart + '</span><b>' + state.hearts + '</b><span>на балансе</span></div><div class="tile lg"><span class="ti">' + IC.pig + '</span><b>' + state.piggy + '</b><span>в Копилке</span></div></div>' + '<div class="card list">' +
    (state.ops.length ? state.ops.slice(0, 60).map(function (o) {
      var parts = []; if (o.hearts) parts.push((o.hearts > 0 ? '+' : '') + o.hearts + ' ♥'); if (o.lightning) parts.push((o.lightning > 0 ? '+' : '') + o.lightning + ' ⚡'); if (o.piggy) parts.push((o.piggy > 0 ? '+' : '') + o.piggy + ' в Копилку');
      return '<div class="item"><div class="grow"><b>' + esc(o.title) + '</b><div class="hint">' + fmtTime(o.at) + '</div></div><span class="num plus" style="text-align:right">' + parts.join('<br>') + '</span></div>';
    }).join('') : '<p class="hint" style="padding:8px 0">Операций пока не было.</p>') + '</div>');
  if (ui.menuView === 'profile') return subPage('Профиль', '<div class="card prof">' + avatar(84) + '<div><b class="big-n">' + esc(state.profile.name) + '</b><div class="hint">' + state.profile.age + ' ' + plural(state.profile.age, 'год', 'года', 'лет') + ' · ' + state.sessions.length + ' ' + plural(state.sessions.length, 'зарядка', 'зарядки', 'зарядок') + '</div></div></div>' +
    '<div class="card">' + skinPicker(state.settings.skin, 'set-skin') + '</div>' +
    '<div class="card item"><span class="ico-g">' + IC.speak + '</span><div class="grow"><b>Голос Пико</b><div class="hint">' + (('speechSynthesis' in window) ? (ruVoice ? esc(ruVoice.name) : 'Голос системы') : 'Только субтитры') + '</div></div><label class="switch"><input type="checkbox" data-set="voice"' + (state.settings.voice ? ' checked' : '') + ' aria-label="Голос Пико"><span></span></label></div>' +
    '<div class="card item"><span class="ico-g">' + IC.note + '</span><div class="grow"><b>Музыка на зарядке</b><div class="hint">Весёлый ритм, тише, когда говорит Пико</div></div><label class="switch"><input type="checkbox" data-set="music"' + (state.settings.music ? ' checked' : '') + ' aria-label="Музыка на зарядке"><span></span></label></div>' +
    '<div class="card stack g12"><button class="btn-green wide" data-act="sound-test">Проверить звук</button><p class="hint" id="soundInfo" aria-live="polite">Нажми, чтобы услышать музыку и голос Пико.</p></div>' +
    '<p class="hint">Имя и возраст меняет родитель в родительском режиме.</p>');
  if (ui.menuView === 'about') return subPage('О приложении', '<div class="card stack g12">' + aboutHtml() + '</div>');
  var pc = pendingCount();
  var rows = [['history', 'wallet', 'Баланс'], ['profile', 'user', 'Профиль'], ['about', 'info', 'Информация'], ['parent', 'gear', 'Настройки' + (pc ? ' <em class="badge in">' + pc + '</em>' : '')], ['lock', 'lockf', 'Родительский режим'], ['about', 'bolt2', 'О приложении']];
  return '<div class="menu-wrap"><div class="sheet"><div class="sheet-h">' + logo('md') + '</div><nav class="mlist">' + rows.map(function (r, i) {
    return '<button class="mrow' + (ui.menuHi === i ? ' on' : '') + '" data-act="menu-view" data-arg="' + r[0] + '" data-i="' + i + '"><span class="mi">' + IC[r[1]] + '</span><span>' + r[2] + '</span></button>';
  }).join('') + '</nav></div></div>';
}
function subPage(title, body) { return hdr('<div class="row hdr-sub"><button class="round-back light" data-act="menu-view" data-arg="" aria-label="Назад">' + IC.back + '</button><h1 class="hdr-t">' + title + '</h1></div>') + '<div class="page">' + body + '</div>'; }
function aboutHtml() {
  return logo('md dark') + '<p>Детская утренняя зарядка с тренером Пико для детей 4–17 лет. Пико смотрит через камеру, считает повторы и подсказывает технику.</p>' +
    '<h3>Камера</h3><p class="hint">Кадры обрабатываются на устройстве моделью MediaPipe Pose Landmarker. Видео и фото не записываются и никуда не отправляются. Микрофон не используется.</p>' +
    '<h3>Сеть</h3><p class="hint">Кадры камеры, имя, возраст, баланс и история остаются на устройстве. Если модель распознавания не встроена в установку, при первой зарядке браузер скачивает её с публичного сервера (jsDelivr, Google): этот сервер видит технические данные запроса, например IP-адрес.</p>' +
    '<h3>Данные</h3><p class="hint">Имя, возраст, баланс, дела и история хранятся только в этом браузере. PIN хранится как хеш PBKDF2 с солью. Удалить всё можно в родительском режиме.</p>' +
    '<h3>Оператор</h3><p class="hint">АНО «Центр поддержки самозанятых «Мир самозанятых»», mir.samozanyatyh@yandex.ru</p>';
}

// ---------- result ----------
function vResult() {
  var r = ui.result, sc = r.score;
  var goal = state.goals.find(function (g) { return g.id === state.selectedGoalId; });
  var line = function (name, v, hint) { return '<div class="sline"><div class="row between"><b>' + name + '</b><b class="num">' + v + '%</b></div><div class="pbar"><i style="width:' + v + '%"></i></div><span class="hint">' + hint + '</span></div>'; };
  return hdr('', { sub: esc(r.program) }) + '<div class="page"><div class="chain">' +
    '<div class="banner"><b>Баллы за зарядку:</b><span>точность меткость кучность.</span></div>' +
    '<div class="card rcard"><span class="ico-tile">' + IC.heart + '</span><div class="stack g4"><b>' + (r.hearts ? (r.manual ? 'Ждут подтверждения: ' : 'Тебе начислено ') + r.hearts + ' ' + plural(r.hearts, 'Сердце', 'Сердца', 'Сердец') + '!' : 'В этот раз Сердец нет') + '</b><span class="hint">' + (r.manual ? 'Зарядка была без камеры, поэтому Сердца придут после подтверждения родителя' : r.toPiggy ? 'Из них ' + r.toPiggy + ' ' + plural(r.toPiggy, 'Сердце', 'Сердца', 'Сердец') + ' перечислено в Копилку' : sc.reps ? 'Копилка пополнится с больших наград' : 'Пико не насчитал повторов. Попробуем ещё?') + '</span><span class="hint">Всего на балансе ' + state.hearts + ' ' + plural(state.hearts, 'Сердце', 'Сердца', 'Сердец') + '</span><span class="hint">Всего в Копилке ' + state.piggy + ' ' + plural(state.piggy, 'Сердце', 'Сердца', 'Сердец') + '</span></div></div>' +
    '<div class="card stack g16"><div class="row"><span class="ico-tile">' + piko('happy', 54, true) + '</span><div class="stack g4"><b>' + sc.reps + ' ' + plural(sc.reps, 'повтор', 'повтора', 'повторов') + '</b><span class="hint" data-sub>' + (sc.reps ? 'Зарядка окончена! Ты молодец!' : 'Встань перед камерой целиком, и всё получится.') + '</span></div></div>' +
    line('Точность', sc.accuracy, 'Техника: ровный корпус, симметрия, прямые руки и ноги') + line('Меткость', sc.precision, 'Насколько полно ты делал каждое движение') + line('Кучность', sc.consistency, 'Ровный темп от повтора к повтору') + '</div>' +
    (state.lightning > 0 ? '<div class="card rcard"><span class="ico-tile">' + IC.bolt + '</span><div class="stack g4"><b>У тебя ' + state.lightning + ' ' + plural(state.lightning, 'Молния', 'Молнии', 'Молний') + '</b><span class="hint"><b>Что с ними сделать:</b></span><ol class="hint ol"><li>Обменять на Сердца</li><li>Добавить в Копилку</li></ol></div></div>' : '') +
    '<div class="card pad0"><button class="btn-green wide" data-act="result-rewards">Выбрать вознаграждение</button><p class="hint in">Тут ты можешь выбрать, на что потратить заработанные Сердца и Молнии</p></div>' +
    (goal ? goalCard() : '') + '</div><button class="btn-dark wide" data-act="result-done">На главную</button></div>';
}

// ---------- PIN pad ----------
function pinPad() {
  var d = ''; for (var i = 0; i < 4; i++) d += '<i class="' + (i < ui.pin.length ? 'on' : '') + '"></i>';
  var k = ''; [1, 2, 3, 4, 5, 6, 7, 8, 9, '', 0, 'del'].forEach(function (x) {
    if (x === '') k += '<button class="blank" tabindex="-1" aria-hidden="true"></button>';
    else if (x === 'del') k += '<button data-act="pin" data-arg="del" aria-label="Стереть">' + IC.back + '</button>';
    else k += '<button data-act="pin" data-arg="' + x + '">' + x + '</button>';
  });
  return '<div class="stack g16"><div class="pin-dots" id="pinDots">' + d + '</div><p class="small" id="pinMsg" style="text-align:center;min-height:1.5em;color:oklch(50% 0.17 22)">' + esc(ui.pinMsg) + '</p><div class="keypad">' + k + '</div></div>';
}
function refreshPin() { var d = $('#pinDots'); if (d) d.querySelectorAll('i').forEach(function (el, i) { el.className = i < ui.pin.length ? 'on' : ''; }); var m = $('#pinMsg'); if (m) m.textContent = ui.pinMsg; }
function shakePin() { var d = $('#pinDots'); if (d) { d.classList.remove('shake'); void d.offsetWidth; d.classList.add('shake'); } }
async function pinInput(arg) {
  if (ui.pinBusy) return;
  if (arg === 'del') { ui.pin = ui.pin.slice(0, -1); refreshPin(); return; }
  if (ui.pin.length >= 4) return;
  ui.pin += arg; ui.pinMsg = ''; refreshPin();
  if (ui.pin.length < 4) return;
  var pin = ui.pin, mode = ui.pinMode;
  if (mode === 'ob1' || mode === 'ch1') { ui.pinFirst = pin; ui.pin = ''; ui.pinMode = mode === 'ob1' ? 'ob2' : 'ch2'; render(); return; }
  if (mode === 'ob2' || mode === 'ch2') {
    if (pin !== ui.pinFirst) { ui.pin = ''; ui.pinFirst = ''; ui.pinMode = mode === 'ob2' ? 'ob1' : 'ch1'; ui.pinMsg = 'PIN не совпал. Попробуйте ещё раз.'; render(); shakePin(); return; }
    ui.pinBusy = true;
    try { await savePin(pin); } catch (e) { ui.pinBusy = false; ui.pin = ''; ui.pinMsg = 'Браузер не дал сохранить PIN. Откройте приложение через https или localhost.'; render(); return; }
    ui.pinBusy = false; ui.pin = ''; ui.pinFirst = '';
    if (mode === 'ob2') { ui.pinMode = null; ui.ob = 2; render(); } else { ui.pinMode = null; ui.parentUntil = Date.now() + PARENT_TTL; render(); toast('PIN изменён'); }
    return;
  }
  if (mode === 'obv') {
    ui.pinBusy = true; var rv = await verifyPin(pin); ui.pinBusy = false; ui.pin = '';
    if (rv.ok) { ui.pinMode = null; ui.pinMsg = ''; ui.ob = 2; render(); return; }
    ui.pinMsg = rv.lockedMs ? 'Слишком много попыток. Подождите ' + Math.ceil(rv.lockedMs / 1000) + ' сек.' : 'Неверный PIN. Осталось попыток: ' + rv.left + '.';
    refreshPin(); shakePin(); return;
  }
  if (mode === 'verify') {
    ui.pinBusy = true; var r = await verifyPin(pin); ui.pinBusy = false; ui.pin = '';
    if (r.ok) { ui.pinMode = null; ui.pinMsg = ''; ui.parentUntil = Date.now() + PARENT_TTL; render(); return; }
    ui.pinMsg = r.lockedMs ? 'Слишком много попыток. Подождите ' + Math.ceil(r.lockedMs / 1000) + ' сек.' : 'Неверный PIN. Осталось попыток: ' + r.left + '.';
    refreshPin(); shakePin();
  }
}
function vPin() {
  if (ui.pinMode === 'ch1' || ui.pinMode === 'ch2') { /* смена PIN */ }
  else if (!hasPin()) ui.pinMode = 'ch1';
  else ui.pinMode = 'verify';
  var title = ui.pinMode === 'verify' ? 'Родительский режим' : ui.pinMode === 'ch1' ? 'Придумайте PIN' : 'Повторите PIN';
  return '<div class="topbar"><button class="icon-btn" data-act="close-parent" aria-label="Назад">' + IC.back + '</button></div>' +
    '<div class="pad stack g24"><div class="stack g8" style="text-align:center;align-items:center"><div class="icon-btn" style="width:56px;height:56px">' + IC.lock + '</div><h2>' + title + '</h2><p class="muted small">Введите 4 цифры. Ребёнку сюда не нужно.</p></div>' + pinPad() + '</div>';
}

// ---------- parent ----------
function vParent() {
  var tabs = [['inbox', 'Запросы'], ['tasks', 'Дела и цели'], ['settings', 'Настройки'], ['stats', 'Зарядки'], ['cloud', 'Облако'], ['safety', 'Профиль и данные']];
  var body = ui.ptab === 'inbox' ? pInbox() : ui.ptab === 'tasks' ? pTasks() : ui.ptab === 'settings' ? pSettings() : ui.ptab === 'stats' ? pStats() : ui.ptab === 'cloud' ? pCloud() : pSafety();
  return '<div class="topbar"><button class="icon-btn" data-act="close-parent" aria-label="Выйти">' + IC.back + '</button><div class="grow" style="flex:1"><b>Родительский режим</b><div class="xs muted">Заблокируется сам через 15 минут</div></div><button class="btn sm soft" data-act="lock-parent">' + IC.lock.replace('<svg', '<svg width="18" height="18"') + 'Закрыть</button></div>' +
    '<div class="pad stack g24" style="padding-top:16px"><div class="seg">' + tabs.map(function (t) { return '<button data-act="ptab" data-arg="' + t[0] + '" aria-pressed="' + (ui.ptab === t[0]) + '">' + t[1] + '</button>'; }).join('') + '</div>' + body + '</div>';
}
function pInbox() {
  var logs = state.taskLogs.filter(function (l) { return l.status === 'pending'; }), reqs = state.requests.filter(function (r) { return r.status === 'pending'; });
  if (!logs.length && !reqs.length) return '<p class="empty">Всё разобрано. Новые дела и запросы ребёнка появятся здесь.</p>';
  var row = function (title, sub, a, id) { return '<div class="item"><div class="grow"><b>' + esc(title) + '</b><div class="small muted">' + sub + '</div></div><button class="btn sm danger" data-act="' + a + '-no" data-arg="' + esc(id) + '" aria-label="Отклонить">Нет</button><button class="btn sm" data-act="' + a + '-yes" data-arg="' + esc(id) + '">Да</button></div>'; };
  var drawingGallery = '';
  if (logs.some(function (l) { return l.taskId === 'art-draw'; })) {
    var images = [];
    try {
      var saved = JSON.parse(localStorage.getItem('yz_gallery_v1') || '[]');
      if (Array.isArray(saved)) images = saved.filter(function (src) {
        return typeof src === 'string' && src.length <= 60000 && /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(src);
      }).slice(0, 6);
    } catch (e) { images = []; }
    drawingGallery = '<div class="panel stack g8"><b>Недавние рисунки ребёнка</b>' +
      (images.length ? '<div class="row" style="flex-wrap:wrap;gap:8px">' + images.map(function (src) { return '<img src="' + src + '" alt="Рисунок ребёнка" style="width:76px;height:76px;object-fit:cover;border-radius:12px;border:1px solid var(--line)">'; }).join('') + '</div>' :
        '<p class="small muted">Сохранённые рисунки на этом устройстве не найдены. Попросите ребёнка открыть галерею Пико.</p>') +
      '<p class="small muted">Изображения читаются только из галереи этого устройства. Проверьте рисунок перед подтверждением задания.</p></div>';
  }
  return (reqs.length ? '<section class="section"><h3>Награды и Копилка</h3><div class="list">' + reqs.map(function (r) { return row(r.title, (r.kind === 'withdraw' ? 'Вывести ' : 'Списать ') + r.amount + ' ♥ · ' + fmtTime(r.at), 'req', r.id); }).join('') + '</div></section>' : '') +
    (logs.length ? '<section class="section"><h3>Дела</h3>' + drawingGallery + '<div class="list">' + logs.map(function (l) { return row(l.title, '+' + l.hearts + ' ♥ · ' + fmtTime(l.at), 'log', l.id); }).join('') + '</div></section>' : '');
}
function pTasks() {
  return '<section class="section"><h3>Дела</h3><div class="list">' + (state.tasks.length ? '' : '<p class="empty">Дел пока нет. Добавьте первое ниже.</p>') + state.tasks.map(function (t) { return '<div class="item"><div class="grow"><b>' + esc(t.title) + '</b><div class="small muted">' + CATS[t.category] + ' · +' + t.hearts + ' ♥</div></div><button class="btn sm ghost" data-act="del-task" data-arg="' + esc(t.id) + '">Убрать</button></div>'; }).join('') + '</div>' +
    '<div class="panel stack g12"><b>Новое дело</b><input type="text" id="ntTitle" maxlength="60" placeholder="Например, Сделал уроки"><div class="row"><select id="ntCat">' + Object.keys(CATS).map(function (k) { return '<option value="' + k + '">' + CATS[k] + '</option>'; }).join('') + '</select><input type="number" id="ntHearts" min="1" max="20" value="3" style="max-width:90px" aria-label="Сердец"></div><button class="btn sm" data-act="add-task">Добавить</button></div></section>' +
    '<section class="section"><h3>Цели</h3><div class="list">' + (state.goals.length ? '' : '<p class="empty">Целей пока нет. Добавьте, на что ребёнок копит.</p>') + state.goals.map(function (g) { return '<div class="item"><div class="grow"><b>' + esc(g.title) + '</b><div class="small muted">' + g.price + ' ♥</div></div><button class="btn sm ghost" data-act="del-goal" data-arg="' + esc(g.id) + '">Убрать</button></div>'; }).join('') + '</div>' +
    '<div class="panel stack g12"><b>Новая цель</b><div class="row"><input type="text" id="ngTitle" maxlength="40" placeholder="Например, Самокат"><input type="number" id="ngPrice" min="1" max="99999" value="100" style="max-width:110px" aria-label="Цена"></div><button class="btn sm" data-act="add-goal">Добавить</button></div></section>';
}
function numSet(key, label, sub, min, max) { return '<label class="item"><span class="grow"><b>' + label + '</b><span class="small muted" style="display:block">' + sub + '</span></span><input type="number" data-set="' + key + '" min="' + min + '" max="' + max + '" value="' + state.settings[key] + '" style="max-width:92px"></label>'; }
function boolSet(key, label, sub) { return '<div class="item"><div class="grow"><b>' + label + '</b><div class="small muted">' + sub + '</div></div><label class="switch"><input type="checkbox" data-set="' + key + '"' + (state.settings[key] ? ' checked' : '') + ' aria-label="' + label + '"><span></span></label></div>'; }
function pSettings() {
  return '<div class="list">' + numSet('piggyPercent', 'Доля в Копилку, %', 'Сколько от каждой награды откладывается', 0, 50) + numSet('interestPercent', 'Проценты Копилки, %', 'Начисляются Молниями раз в неделю', 0, 10) + numSet('exchangeRate', 'Курс Молнии', 'Сколько Сердец за 1 Молнию', 1, 10) + numSet('hintIntervalSec', 'Пауза между подсказками, сек', 'Как часто Пико поправляет технику', 4, 20) +
    boolSet('showSkeleton', 'Показывать скелет', 'Линии поверх видео во время зарядки') + boolSet('voice', 'Голос Пико', 'Озвучка подсказок, иначе только субтитры') + '</div>' + (window.YZAiSettings ? window.YZAiSettings.render() : '');
}
function pStats() {
  if (!state.sessions.length) return '<p class="empty">Зарядок пока не было.</p>';
  return '<div class="list">' + state.sessions.slice(0, 30).map(function (x) { return '<div class="item"><div class="grow"><b>' + esc(x.program) + '</b><div class="small muted">' + fmtTime(x.at) + ' · ' + x.reps + ' повт. · Точность ' + x.accuracy + ' · Меткость ' + x.precision + ' · Кучность ' + x.consistency + '</div></div>' + coin('h', '+' + x.hearts) + '</div>'; }).join('') + '</div>';
}
function pCloud() {
  var linked = !!(window.YZCloudSync && window.YZCloudSync.isPaired());
  var account = window.YZParentAccount ? window.YZParentAccount.render(state.profile) : '<p class="small muted">Модуль аккаунта родителя не загружен.</p>';
  return account +
    '<section class="section"><h3>Привязка по коду</h3><p class="small muted">Если код уже выпущен на сайте, его можно ввести здесь.</p><div class="row"><input id="cloudPairCode" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="000000" aria-label="Код привязки"><button class="btn sm" data-act="cloud-pair">Привязать</button></div><p class="small muted">' + (linked ? 'Устройство привязано. История занятий будет синхронизироваться при появлении сети.' : 'Устройство пока не привязано.') + '</p><p id="cloudStatus" class="small muted" aria-live="polite"></p><a class="small" href="../parent.html" target="_blank" rel="noopener">Открыть полный кабинет на сайте</a></section>' +
    '<section class="section"><h3>Онлайн-стримы</h3><p class="small muted">Откройте расписание стримов и отметьте участие после подключения к трансляции.</p><a class="btn sm soft" href="live.html">Открыть стримы</a></section>';
}

function pSafety() {
  var ages = ''; for (var a = 4; a <= 17; a++) ages += '<option value="' + a + '"' + (state.profile.age === a ? ' selected' : '') + '>' + a + '</option>';
  return '<section class="section"><h3>Ребёнок</h3><div class="row"><input type="text" id="pfName" maxlength="24" value="' + esc(state.profile.name) + '" aria-label="Имя"><select id="pfAge" style="max-width:90px" aria-label="Возраст">' + ages + '</select></div><button class="btn sm soft" data-act="save-profile">Сохранить</button></section>' +
    '<section class="section"><h3>PIN</h3><button class="btn sm soft" data-act="change-pin">Сменить PIN</button></section>' +
    '<section class="section"><h3>Удалить все данные</h3><p class="small muted">Профиль, баланс, дела, история и PIN будут удалены с устройства. Восстановить нельзя.</p>' +
    (ui.confirmDel ? '<div class="row"><button class="btn sm soft" data-act="del-cancel">Отмена</button><button class="btn sm danger" data-act="del-all">Да, удалить всё</button></div>' : '<button class="btn sm danger" data-act="del-ask">Удалить все данные</button>') + '</section>';
}

// ---------- session ----------
var CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
var LOCAL = 'vendor/mediapipe';
var CDN_MODEL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';
var LINKS = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28]];
var PTS = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];
var engine = { lm: null, loading: null };
var S = null;
async function loadEngine() {
  if (engine.lm) return engine.lm;
  if (!engine.loading) engine.loading = (async function () {
    var base = CDN, model = CDN_MODEL, mp;
    if (/^https?:$/.test(location.protocol)) {
      try { var probe = await fetch(LOCAL + '/pose_landmarker_lite.task', { method: 'HEAD' }); if (probe.ok) { mp = await import(new URL(LOCAL + '/vision_bundle.mjs', location.href).href); base = new URL(LOCAL, location.href).href; model = base + '/pose_landmarker_lite.task'; } } catch (e) { mp = null; }
    }
    if (!mp) mp = await import(CDN + '/vision_bundle.mjs');
    engine.source = base === CDN ? 'cdn' : 'local';
    var files = await mp.FilesetResolver.forVisionTasks(base + '/wasm');
    var opts = function (d) { return { baseOptions: { modelAssetPath: model, delegate: d }, runningMode: 'VIDEO', numPoses: 2, minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5 }; };
    try { engine.lm = await mp.PoseLandmarker.createFromOptions(files, opts('GPU')); }
    catch (e) { engine.lm = await mp.PoseLandmarker.createFromOptions(files, opts('CPU')); }
    return engine.lm;
  })();
  try { return await engine.loading; } finally { engine.loading = null; }
}
function vSession() {
  var p = S.prog;
  return '<div class="sess"><div class="cam"><video id="v" playsinline muted autoplay></video><canvas id="c"></canvas>' +
    '<div class="nocam" id="nocam" hidden></div>' +
    '<button class="round-back cam-back" data-act="s-stop" aria-label="Закончить">' + IC.back + '</button>' +
    '<button class="round-back cam-music" data-act="s-music" id="musicBtn" aria-label="Музыка" aria-pressed="' + !!state.settings.music + '">' + (state.settings.music ? IC.note : IC.noteOff) + '</button>' +
    '<button class="round-back cam-voice" data-act="s-voice" id="voiceBtn" aria-label="Голос Пико" aria-pressed="' + !!state.settings.voice + '">' + (state.settings.voice ? IC.speak : IC.mute) + '</button>' +
    '<div class="st" id="st" role="status" aria-live="polite">Готовлюсь</div>' +
    '<div class="cnt" id="cnt" aria-live="polite" aria-atomic="true"><b id="cntN">0</b><span id="cntT">/ 0</span></div>' +
    '<div class="overlay" id="ov" aria-live="assertive"><div class="stack g12" style="align-items:center"><span class="ov-top" id="ovTop">Включаю камеру</span><div class="big" id="ovBig">…</div><b id="ovSub" class="ov-sub"></b></div></div></div>' +
    '<div class="sheet-d" id="sheetD"><div class="ex-dots" id="exDots">' + p.exercises.map(function () { return '<i></i>'; }).join('') + '</div>' +
    '<div class="stack g4"><span class="ex-step" id="exStep"></span><h2 class="ex-name" id="exName"></h2><p class="ex-desc" id="exDesc"></p></div>' +
    '<div class="pbar dark"><i id="exBar" style="width:0"></i></div>' +
    '<div class="say-d"><span class="say-pk">' + piko('thinking', 76, true) + '</span><p class="say-b" data-sub aria-live="polite">Готовлюсь…</p></div>' +
    '<div class="ctrls"><button class="ctl" data-act="s-stop">Стоп</button><button class="pause-btn" data-act="s-pause" id="pauseBtn" aria-label="Пауза">' + IC.pause + '</button><button class="ctl" data-act="s-skip">Дальше</button></div>' +
    '<div class="timer num" id="tm">00:00</div>' +
    '<button class="btn-green wide" data-act="s-manual" id="manualBtn" hidden>Засчитать повтор</button></div></div>';
}
async function startSession(pid) {
  var prog = C.PROGRAMS.find(function (p) { return p.id === pid; }); if (!prog) return;
  S = { prog: prog, idx: -1, groups: [], cur: [], n: 0, det: null, ex: null, target: 0, phase: 'boot', status: 'init', cand: null, candAt: 0, lastT: -1, frame: 0, light: 128, asp: 0.75, smooth: YZ.smoother(0.5), lastHint: 0, lastFrameHint: 0, raf: 0, noCam: false, paused: false, pausedAt: 0, exStart: 0, stream: null, timers: [], referenceVideoUrl: ui.championVideoUrl || '', referenceVideoName: ui.championVideoName || '', championClipFilename: ui.championClipFilename || '', championRoutine: !!ui.championRoutine, championMovements: ui.championRoutineMovements || [] };
  ui.championRoutine = false; ui.championRoutineMovements = []; ui.championVideoUrl = ''; ui.championVideoName = ''; ui.championClipFilename = '';
  ui.screen = 'session'; $('#tabs').hidden = true; $('#main').className = 'dark notabs';
  $('#main').innerHTML = vSession(); $('#main').scrollTop = 0;
  hush(); Music.start(); if (NATIVE.awake) { try { NATIVE.awake.keepAwake().catch(function () { }); S.nativeAwake = true; } catch (e) { } } say('Включаю камеру. Встань так, чтобы я видел тебя целиком, от головы до ног.', { prio: 3, mood: 'thinking' });
  var my = S;
  try {
    my.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
    if (S !== my) { my.stream.getTracks().forEach(function (t) { t.stop(); }); return; }
    var V = $('#v'); V.srcObject = my.stream; await V.play();
    try { if (!NATIVE.awake && navigator.wakeLock) my.wake = await navigator.wakeLock.request('screen'); } catch (e) { }
  } catch (e) {
    if (S !== my) return;
    noCam('Камера недоступна' + (e && e.name === 'NotAllowedError' ? ': доступ запрещён в браузере' : '') + '. Можно заниматься и нажимать «Засчитать повтор».');
  }
  if (!my.noCam) {
    $('#ovTop').textContent = 'Загружаю модель';
    try { await loadEngine(); }
    catch (e) { if (S !== my) return; noCam('Не удалось загрузить модель распознавания. Для первого запуска нужен интернет. Пока можно считать вручную.'); }
  }
  if (S !== my) return;
  S.raf = requestAnimationFrame(loop);
  nextExercise();
}
function noCam(msg) {
  S.noCam = true;
  var n = $('#nocam'); n.hidden = false; n.innerHTML = '<div class="stack g12" style="align-items:center">' + piko('error', 80, false) + '<p>' + esc(msg) + '</p></div>';
  $('#manualBtn').hidden = false; $('#st').hidden = true;
  speak(msg, 'error');
}
function later(fn, ms) { var my = S; var id = setTimeout(function () { if (S === my) fn(); }, ms); S.timers.push(id); }
function nextExercise() {
  S.idx++;
  if (S.idx >= S.prog.exercises.length) return endSession();
  var ex = C.exerciseForAge ? C.exerciseForAge(S.prog.exercises[S.idx], state.profile.age) : C.EXERCISES[S.prog.exercises[S.idx]];
  var routineMove = S.championRoutine ? S.championMovements[S.idx] : null;
  S.ex = ex; S.target = C.targetFor(ex, state.profile.age); S.det = YZ.createDetector(ex.kind); S.cur = []; S.n = 0; S.phase = 'prep';
  $('#exStep').textContent = (S.championRoutine ? 'Движение ' : 'Упражнение ') + (S.idx + 1) + ' из ' + S.prog.exercises.length;
  $('#exName').textContent = routineMove ? routineMove.title : ex.name;
  setAvatarPose(routineMove ? routineMove.kind : 'idle'); $('#exDesc').textContent = routineMove ? (routineMove.note || ex.description) : ex.description;
  $('#cntN').textContent = '0'; $('#cntT').textContent = '/ ' + S.target + ' ' + ex.unit; $('#exBar').style.width = '0'; $('#tm').textContent = '00:00';
  document.querySelectorAll('#exDots i').forEach(function (el, i) { el.className = i < S.idx ? 'done' : i === S.idx ? 'cur' : ''; });
  var ov = $('#ov'); ov.hidden = false; $('#ovTop').textContent = 'Приготовься'; $('#ovSub').textContent = ex.name;
  $('#ovBig').textContent = '👀';
  var c = 3, started = false;
  var go = function () { ov.hidden = true; S.phase = 'go'; S.exStart = performance.now(); S.lastRepAt = S.exStart; S.det.reset(S.exStart); S.smooth = YZ.smoother(0.5); };
  var tick = function () { if (c > 0) { $('#ovBig').textContent = c; say(String(c), { prio: 3 }); c--; later(tick, 1000); } else { $('#ovBig').textContent = '!'; say('Начали!', { prio: 3 }); go(); } };
  var ready = function () { if (started || !S || S.phase !== 'prep') return; started = true; tick(); };
  coachIntro(ex, S.target, S.idx === 0, ready);
  later(ready, S.idx === 0 ? 16000 : 11000);
}
function onRep(ev) {
  if (S.phase !== 'go') return;
  S.cur.push({ amp: ev.amp, form: ev.form, dur: ev.dur }); S.n++;
  $('#cntN').textContent = S.n; var c = $('#cnt'); c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop');
  $('#exBar').style.width = Math.min(100, S.n / S.target * 100) + '%';
  if (S.n >= S.target) return finishExercise(false);
  var left = S.target - S.n;
  S.lastRepAt = performance.now();
  coachRep();
}
function finishExercise(timeout) {
  if (S.phase !== 'go' && S.phase !== 'prep') return;
  S.groups.push(S.cur); S.phase = 'rest';
  var last = S.idx + 1 >= S.prog.exercises.length;
  coachDone(timeout, last); if (!last) Music.fanfare(false);
  var ov = $('#ov'); ov.hidden = false; $('#ovTop').textContent = timeout ? 'Время вышло' : 'Готово!'; $('#ovBig').textContent = '✓';
  $('#ovSub').textContent = last ? 'Последнее упражнение позади' : 'Дальше: ' + C.EXERCISES[S.prog.exercises[S.idx + 1]].name;
  later(nextExercise, last ? 2500 : 4500);
}
function setStatus(q, t) {
  if (q === S.status) { S.cand = null; return; }
  if (S.cand !== q) { S.cand = q; S.candAt = t; return; }
  if (t - S.candAt > 600) {
    S.status = q; S.cand = null;
    var st = $('#st'); st.textContent = C.STATUS_LABEL[q] || q; st.className = 'st' + (q === 'ok' ? ' ok' : '');
    if (q !== 'ok' && S.phase === 'go' && t - S.lastFrameHint > 3000) { S.lastFrameHint = t; say(C.FRAME_HINTS[q], { prio: 3 }); }
  }
}
function brightness(V) {
  try { var bc = S.bc || (S.bc = document.createElement('canvas')); bc.width = 16; bc.height = 12; var bx = bc.getContext('2d', { willReadFrequently: true }); bx.drawImage(V, 0, 0, 16, 12); var d = bx.getImageData(0, 0, 16, 12).data, s = 0; for (var i = 0; i < d.length; i += 4) s += (d[i] + d[i + 1] + d[i + 2]) / 3; return s / (d.length / 4); } catch (e) { return 128; }
}
function draw(CV, X, p, ok) {
  X.clearRect(0, 0, CV.width, CV.height);
  if (!state.settings.showSkeleton || !p) return;
  var W = CV.width, H = CV.height;
  X.lineWidth = Math.max(3, W / 120); X.lineCap = 'round';
  X.strokeStyle = ok ? 'rgba(124,252,106,0.95)' : 'rgba(255,196,0,0.95)'; X.fillStyle = '#F6FFF8';
  LINKS.forEach(function (l) { var a = p[l[0]], b = p[l[1]]; X.beginPath(); X.moveTo(a.x * W, a.y * H); X.lineTo(b.x * W, b.y * H); X.stroke(); });
  PTS.forEach(function (j) { var q = p[j]; X.beginPath(); X.arc(q.x * W, q.y * H, Math.max(4, W / 90), 0, Math.PI * 2); X.fill(); });
}
function loop() {
  if (!S) return;
  S.raf = requestAnimationFrame(loop);
  var t = performance.now();
  if (S.phase === 'go' && !S.paused) {
    var el = (t - S.exStart) / 1000;
    var tm = $('#tm'); if (tm) tm.textContent = String(Math.floor(el / 60)).padStart(2, '0') + ':' + String(Math.floor(el % 60)).padStart(2, '0');
    if (el > S.ex.maxSec) { finishExercise(true); return; }
  }
  coachNudge(t);
  if (S.noCam || !engine.lm) return;
  var V = $('#v'), CV = $('#c'); if (!V || !CV || V.readyState < 2) return;
  if (CV.width !== V.videoWidth && V.videoWidth) { CV.width = V.videoWidth; CV.height = V.videoHeight; S.asp = V.videoWidth / Math.max(1, V.videoHeight); }
  if (t - S.lastT < (S.gap || 33)) return;
  S.lastT = t; S.frame++;
  if (S.frame % 15 === 0) S.light = brightness(V);
  var res, t0 = performance.now(); try { res = engine.lm.detectForVideo(V, t); S.detErr = 0; var dt = performance.now() - t0; S.dtAvg = S.dtAvg ? S.dtAvg * 0.9 + dt * 0.1 : dt; S.gap = Math.max(33, Math.min(125, S.dtAvg * 2)); } catch (e) { S.detErr = (S.detErr || 0) + 1; if (S.detErr === 1 && window.console) console.warn('YZ detect failed', e); if (S.detErr >= 45) { try { engine.lm.close(); } catch (e2) { } engine.lm = null; noCam('Распознавание остановилось из-за ошибки модели. Можно продолжить вручную или перезапустить зарядку.'); } return; }
  var poses = (res && res.landmarks) || [];
  var q = YZ.quality(poses, S.light);
  setStatus(q, t);
  draw(CV, CV.getContext('2d'), poses[0], q === 'ok');
  if (q !== 'ok') { S.smooth = YZ.smoother(0.5); return; }
  if (S.status !== 'ok' || S.phase !== 'go' || S.paused) return;
  var raw = poses[0], P = [];
  for (var i = 0; i < raw.length; i++) P.push({ x: raw[i].x * S.asp, y: raw[i].y, z: typeof raw[i].z === 'number' ? raw[i].z * S.asp : 0, visibility: raw[i].visibility });
  var evs = S.det.update(S.smooth(P), t);
  for (var k = 0; k < evs.length && S && S.phase === 'go'; k++) {
    var ev = evs[k];
    if (ev.type === 'rep') onRep(ev);
    else if (ev.type === 'form' && t - S.lastHint > state.settings.hintIntervalSec * 1000) { S.lastHint = t; say(C.FORM_HINTS[ev.id] || '', { prio: 3 }); }
  }
}
function stopCamera() {
  if (!S) return;
  cancelAnimationFrame(S.raf); S.timers.forEach(clearTimeout);
  if (S.stream) S.stream.getTracks().forEach(function (tr) { tr.stop(); });
  if (S.wake) { try { S.wake.release(); } catch (e) { } S.wake = null; }
  if (S.nativeAwake && NATIVE.awake) { NATIVE.awake.allowSleep().catch(function () { }); S.nativeAwake = false; }
}
function endSession() {
  setAvatarTalking(false); setAvatarPose('idle');
  var groups = S.groups, prog = S.prog, manual = S.noCam;
  stopCamera(); S.timers = []; S.phase = 'thanks';
  var sh = $('#sheetD'), ov = $('#ov');
  if (ov) ov.hidden = true;
  if (sh) sh.innerHTML = '<div class="thanks"><h2>Спасибо!<br>Зарядка сделана!</h2><p>Пико считает твои баллы: Точность, Меткость и Кучность. Ещё пара секунд, и на экране появятся результаты.</p><div class="row" style="justify-content:center;gap:14px"><span class="spin"></span><b class="num big-t" id="thT">00:03</b></div></div>';
  hush(); Music.stop(0.4); Music.fanfare(true); say('Ура! Спасибо! Зарядка сделана! Сейчас посчитаю твои баллы.', { prio: 3, mood: 'thinking' });
  var my = S, left = 3;
  var tick = function () { if (S !== my) return; left--; var el = $('#thT'); if (el) el.textContent = '00:0' + Math.max(0, left); if (left > 0) setTimeout(tick, 1000); else { S = null; finishSession(groups, prog, manual); } };
  setTimeout(tick, 1000);
}
function finishSession(groups, prog, manual) {
  var score = C.computeScore(groups), hearts = C.heartsForScore(score), toPiggy = hearts && !manual ? C.piggyShare(state, hearts) : 0;
  update(function (s) {
    var n = s;
    if (hearts && manual) n = Object.assign({}, n, { taskLogs: [{ id: C.uid(), taskId: 'workout-manual-' + C.uid(), title: 'Зарядка без камеры: ' + prog.name, hearts: hearts, at: Date.now(), day: C.dayKey(), status: 'pending' }].concat(n.taskLogs).slice(0, 500) });
    else n = C.earn(n, hearts, 'Зарядка: ' + prog.name);
    return Object.assign({}, n, { sessions: [{ id: C.uid(), at: Date.now(), program: prog.name + (manual ? ' (без камеры)' : ''), reps: score.reps, accuracy: score.accuracy, precision: score.precision, consistency: score.consistency, hearts: hearts }].concat(n.sessions).slice(0, 100) });
  });
  if (window.YZCloudSync) window.YZCloudSync.syncSessions(state.sessions).catch(function () {});
  ui.result = { score: score, hearts: hearts, toPiggy: toPiggy, program: prog.name, manual: !!(manual && hearts) };
  ui.screen = 'result'; render();
  speak(!score.reps ? 'В этот раз я не насчитал повторов. Попробуем ещё?' : manual ? 'Зарядка окончена! Сердца придут, когда родитель подтвердит.' : 'Зарядка окончена! Тебе начислено ' + hearts + ' ' + plural(hearts, 'Сердце', 'Сердца', 'Сердец') + '. Молодец!', score.reps ? 'happy' : 'idle');
}
function abortSession() { stopCamera(); S = null; hush(); Music.stop(); ui.screen = null; ui.tab = 'workout'; render(); }

// ---------- events ----------
var ACT = {
  tab: function (a) { ui.tab = a; ui.menuView = null; hush(); render(); },
  'coloring-select-age': function(a){localStorage.setItem('yz_coloring_active_band',a);ui.coloringCat='';render();},
  'coloring-category': function(a){ui.coloringCat=a;render();},
  'coloring-done': function(a){if(window.YZColoring){window.YZColoring.complete(a);render();}},
  'coloring-next-batch': function(){var b=activeColorBand(),k='yz_coloring_batch_'+b.id,n=Math.max(0,+(localStorage.getItem(k)||0)),xs=window.YZColoring.items(b,n);if(window.YZColoring.completed(xs)===100){localStorage.setItem(k,String(n+1));ui.coloringCat=b.cats[0];render();}},
  'coloring-next-age': function(a){var b=window.YZColoring.BANDS.find(function(x){return x.id===a;});if(b){localStorage.setItem('yz_coloring_active_band',b.id);ui.coloringCat=b.cats[0];render();}},
  'ob-skin': function (a) { ui.obName = ($('#obName') || {}).value || ui.obName; ui.obSkin = a; render(); },
  'set-skin': function (a) { update(function (s) { return Object.assign({}, s, { settings: Object.assign({}, s.settings, { skin: a }) }); }); render(); speak(a === 'blue' ? 'Привет! Теперь я синий. Погнали!' : 'Привет! Я снова зелёный. Заряжаемся!', 'happy'); },
  prep: function (a) { hush(); ui.prepProg = a; ui.screen = 'prep'; render(); speak('Поставь телефон вертикально и отойди так, чтобы я видел тебя целиком.', 'idle'); },
  'prep-back': function () { hush(); ui.screen = null; render(); },
  'champion-open': function () { hush(); ui.championReturnTab = ui.tab || 'workout'; ui.championVideoIndex = ui.championVideoIndex || 0; ui.screen = 'champion'; render(); },

  'avatar-toggle': function () {
    var card = document.getElementById('championAvatarCard');
    if (!card) return;
    var showPhoto = !card.classList.contains('show-photo');
    card.classList.toggle('show-photo', showPhoto);
    var btn = card.querySelector('[data-act="avatar-toggle"]');
    if (btn) btn.textContent = showPhoto ? 'Показать 3D-аватар' : 'Показать фотографию';
  },
  'champion-back': function () { ui.screen = null; ui.tab = ui.championReturnTab || 'workout'; render(); },
  'champion-routine-skip': function () { var v = $('#championRoutineVideo'); if (v) { v.pause(); } startChampionWorkout(); },
  'champion-start': function () { startChampionWorkout(); },
  'champion-skip': function () { startChampionWorkout(); },
  'deeds-cat': function (a) { ui.deedCat = a; ui.tab = 'deeds'; render(); },
  'result-rewards': function () { ui.screen = null; ui.tab = 'rewards'; render(); },
  'splash-go': function () { ui.splash = false; render(); speak(greeting().replace(/<[^>]+>/g, ''), 'happy'); },
  'ob-next': function () { ui.ob = 1; render(); },
  'ob-age': function (a) { ui.obName = ($('#obName') || {}).value || ui.obName; ui.obAge = +a; render(); },
  'ob-name': function () { var v = ($('#obName').value || '').trim().slice(0, 24); if (!v) { toast('Напиши имя, чтобы Пико знал, как к тебе обращаться'); $('#obName').focus(); return; } ui.obName = v; ui.ob = 3; ui.pin = ''; ui.pinMsg = ''; ui.pinMode = hasPin() ? 'obv' : 'ob1'; render(); },
  'ob-back': function () { ui.ob = 1; ui.pin = ''; ui.pinFirst = ''; ui.pinMsg = ''; ui.pinMode = null; render(); },
  'ob-privacy': function () { var m = $('#main'); m.innerHTML = '<div class="topbar"><button class="icon-btn" data-act="ob-back2" aria-label="Назад">' + IC.back + '</button></div><div class="pad stack g16">' + aboutHtml() + '</div>'; },
  'ob-back2': function () { render(); },
  'ob-consent': function () {
    if (!$('#obConsent').checked) { toast('Нужно согласие родителя, чтобы включить камеру'); return; }
    ui.obConsent = true;
    update(function (s) { return Object.assign({}, s, { profile: { name: ui.obName, age: ui.obAge, consent: true }, lastInterestAt: Date.now(), settings: Object.assign({}, s.settings, { skin: ui.obSkin || (ui.obAge >= 11 ? 'blue' : 'green') }) }); });
    ui.pinMode = null; ui.tab = 'home'; render();
    speak('Привет, ' + ui.obName + '! Давай зарядимся. Выбери программу.', 'happy');
  },
  pin: function (a) { pinInput(a); },
  start: function (a) { hush(); ui.screen = null; startSession(a); },
  's-stop': function () { if (!S || S.phase === 'thanks') return; var has = S.cur.length || S.groups.some(function (g) { return g.length; }); if (has && !(S.stopAsk && performance.now() - S.stopAsk < 3500)) { S.stopAsk = performance.now(); toast('Нажми «Стоп» ещё раз, чтобы закончить. Засчитаются уже сделанные повторы.'); return; } if (S.phase === 'go' && S.cur.length) { S.groups.push(S.cur); S.phase = 'rest'; } if (S && S.groups.some(function (g) { return g.length; })) { S.cur = []; endSession(); } else abortSession(); },
  's-pause': function () {
    if (!S || S.phase !== 'go') return;
    S.paused = !S.paused; var t = performance.now();
    if (S.paused) { Music.pause(); S.pausedAt = t; $('#pauseBtn').innerHTML = IC.play; speak('Пауза. Отдохни немного.'); }
    else { S.exStart += t - S.pausedAt; S.det.reset(t); $('#pauseBtn').innerHTML = IC.pause; Music.resume(); speak('Продолжаем!'); }
  },
  's-music': function () { update(function (s) { return Object.assign({}, s, { settings: Object.assign({}, s.settings, { music: !s.settings.music }) }); }); var b = $('#musicBtn'); if (b) { b.innerHTML = state.settings.music ? IC.note : IC.noteOff; b.setAttribute('aria-pressed', String(!!state.settings.music)); } if (state.settings.music) { if (!S || !S.paused) Music.start(); } else Music.stop(0.3); },
  'sound-test': function () { var ok = Music.beep(); hush(); VQ.warned = false; say('Привет! Это Пико. Ты меня слышишь?', { prio: 3, mood: 'happy' }); var el = $('#soundInfo'); var pre = ok ? 'Музыка: работает. ' : 'Музыка: звук не поддерживается. '; if (el) { el.textContent = pre + 'Проверяю голос…'; voiceInfo().then(function (t) { var e2 = $('#soundInfo'); if (e2) e2.textContent = pre + t; }).catch(function () { var e2 = $('#soundInfo'); if (e2) e2.textContent = pre + 'Голос не ответил. Проверьте настройки синтеза речи.'; }); } },
  's-voice': function () { update(function (s) { return Object.assign({}, s, { settings: Object.assign({}, s.settings, { voice: !s.settings.voice }) }); }); var b = $('#voiceBtn'); if (b) { b.innerHTML = state.settings.voice ? IC.speak : IC.mute; b.setAttribute('aria-pressed', String(!!state.settings.voice)); } if (!state.settings.voice) { hush(); toast('Пико говорит субтитрами'); } else say('Я снова с тобой! Слушай подсказки.', { prio: 3 }); },
  's-skip': function () { if (S && S.phase === 'go') finishExercise(false); },
  's-manual': function () { if (!S || S.phase !== 'go' || S.paused) return; var t = performance.now(); var last = S.lastManual || S.exStart; S.lastManual = t; onRep({ amp: 70, form: 75, dur: Math.max(0.3, (t - last) / 1000) }); },
  'result-done': function () { ui.screen = null; ui.tab = 'home'; render(); },
  'select-goal': function (a) { update(function (s) { return Object.assign({}, s, { selectedGoalId: a }); }); render(); toast('Цель выбрана. Копим!'); },
  'ask-reward': function (a) { var g = state.goals.find(function (x) { return x.id === a; }); if (update(function (s) { return C.requestReward(s, g); })) { render(); toast('Запрос отправлен родителю'); } },
  'ask-withdraw': function () { var v = Math.floor(+$('#wAmt').value); if (update(function (s) { return C.requestWithdraw(s, v); })) { render(); toast('Запрос на вывод отправлен родителю'); } else toast('Столько в Копилке нет'); },
  'bolt-hearts': function () { update(function (s) { return C.exchangeLightning(s, s.lightning); }); render(); toast('Молнии обменяны на Сердца'); },
  'bolt-piggy': function () { update(function (s) { return C.lightningToPiggy(s, s.lightning); }); render(); toast('Молнии отправлены в Копилку'); },
  cat: function (a) { ui.deedCat = a; render(); },
  'done-task': function (a) { var t = state.tasks.find(function (x) { return x.id === a; }); if (update(function (s) { return C.submitTask(s, t); })) { render(); speak('Здорово! Я передам родителю, чтобы он подтвердил.', 'happy'); toast('Отправлено на подтверждение'); } },
  'menu-view': function (a, el) { if (el && el.getAttribute('data-i')) ui.menuHi = +el.getAttribute('data-i'); if (a === 'parent' || a === 'lock') { ui.ptab = a === 'parent' ? 'settings' : 'inbox'; ui.screen = 'parent'; ui.pin = ''; ui.pinMsg = ''; ui.pinMode = null; ui.confirmDel = false; } else ui.menuView = a || null; render(); },
  'close-parent': function () { ui.parentUntil = 0; ui.screen = null; ui.pinMode = null; ui.pin = ''; render(); },
  'lock-parent': function () { ui.parentUntil = 0; ui.screen = null; render(); toast('Родительский режим закрыт'); },
  ptab: function (a) { ui.ptab = a; ui.confirmDel = false; render(); },
  'cloud-account-register': async function () { if (window.YZParentAccount) { await window.YZParentAccount.handle('register', state.profile); render(); } },
  'cloud-account-login': async function () { if (window.YZParentAccount) { await window.YZParentAccount.handle('login', state.profile); render(); } },
  'cloud-account-refresh': async function () { if (window.YZParentAccount) { await window.YZParentAccount.handle('refresh', state.profile); render(); } },
  'cloud-account-create-child': async function () { if (window.YZParentAccount) { await window.YZParentAccount.handle('create-child', state.profile); render(); } },
  'cloud-account-pair': async function () { if (window.YZParentAccount) { await window.YZParentAccount.handle('pair', state.profile); render(); } },
  'cloud-account-logout': async function () { if (window.YZParentAccount) { await window.YZParentAccount.handle('logout', state.profile); render(); } },
  'cloud-pair': async function () {
    var code = ($('#cloudPairCode') || {}).value || '';
    if (!window.YZCloudSync) { toast('Модуль синхронизации не загружен'); return; }
    var status = $('#cloudStatus');
    if (status) status.textContent = 'Привязываем устройство…';
    try {
      await window.YZCloudSync.pair(code);
      if (status) status.textContent = 'Устройство привязано. История отправлена на синхронизацию.';
      toast('Устройство привязано');
      render();
    } catch (error) {
      if (status) status.textContent = error.message || 'Не удалось привязать устройство';
      toast('Проверьте код и подключение к интернету');
    }
  },
  'req-yes': function (a) { var r = C.decideRequest(state, a, true); state = r.s; save(); render(); if (r.error) toast(r.error); },
  'req-no': function (a) { state = C.decideRequest(state, a, false).s; save(); render(); },
  'log-yes': function (a) { update(function (s) { return C.decideTask(s, a, true); }); render(); },
  'log-no': function (a) { update(function (s) { return C.decideTask(s, a, false); }); render(); },
  'del-task': function (a) { update(function (s) { return Object.assign({}, s, { tasks: s.tasks.filter(function (t) { return t.id !== a; }) }); }); render(); },
  'del-goal': function (a) { update(function (s) { return Object.assign({}, s, { goals: s.goals.filter(function (g) { return g.id !== a; }), selectedGoalId: s.selectedGoalId === a ? null : s.selectedGoalId }); }); render(); },
  'add-task': function () { var t = $('#ntTitle').value.trim().slice(0, 60), h = Math.max(1, Math.min(20, Math.round(+$('#ntHearts').value || 1))), cat = $('#ntCat').value; if (!CATS.hasOwnProperty(cat)) cat = 'deed'; if (!t) { toast('Напишите название дела'); return; } update(function (s) { return Object.assign({}, s, { tasks: s.tasks.concat([{ id: 'u-' + C.uid(), title: t, category: cat, hearts: h }]) }); }); render(); toast('Дело добавлено'); },
  'add-goal': function () { var t = $('#ngTitle').value.trim().slice(0, 40), p = Math.max(1, Math.min(99999, Math.round(+$('#ngPrice').value || 1))); if (!t) { toast('Напишите название цели'); return; } update(function (s) { return Object.assign({}, s, { goals: s.goals.concat([{ id: 'g-' + C.uid(), title: t, price: p }]) }); }); render(); toast('Цель добавлена'); },
  'save-profile': function () { var n = $('#pfName').value.trim().slice(0, 24); if (!n) { toast('Имя не может быть пустым'); return; } update(function (s) { return Object.assign({}, s, { profile: Object.assign({}, s.profile, { name: n, age: +$('#pfAge').value }) }); }); toast('Сохранено'); },
  'change-pin': function () { ui.parentUntil = 0; ui.pinMode = 'ch1'; ui.pin = ''; ui.pinMsg = ''; render(); },
  'del-ask': function () { ui.confirmDel = true; render(); },
  'del-cancel': function () { ui.confirmDel = false; render(); },
  'del-all': function () { [C.STORAGE_KEY, PIN_KEY, LOCK_KEY].forEach(function (k) { localStorage.removeItem(k); }); state = C.initialData(); ui = Object.assign(ui, { tab: 'home', screen: null, ob: 0, obName: '', obAge: 8, obConsent: false, parentUntil: 0, confirmDel: false, pinMode: null, pin: '' }); hush(); render(); toast('Все данные удалены'); }
};
document.addEventListener('click', function (e) {
  if (!window.__yzUnlocked) { window.__yzUnlocked = true; try { Music.unlock(); if ('speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined' && !VQ.cur) { var u0 = new SpeechSynthesisUtterance(' '); u0.volume = 0; speechSynthesis.speak(u0); } } catch (x) { } }
  var el = e.target.closest('[data-act]'); if (!el) return;
  var fn = ACT[el.getAttribute('data-act')]; if (!fn) return;
  if (el.tagName === 'A') e.preventDefault();
  if (ui.screen === 'parent') { if (!parentOpen() && ui.pinMode !== 'ch1' && ui.pinMode !== 'ch2' && ['pin', 'close-parent'].indexOf(el.getAttribute('data-act')) < 0) { render(); return; } touchParent(); }
  fn(el.getAttribute('data-arg'), el);
});
document.addEventListener('change', function (e) {
  var k = e.target.getAttribute && e.target.getAttribute('data-set'); if (!k) return;
  if (k !== 'voice' && k !== 'music' && !parentOpen()) { toast('Родительский режим закрыт. Введите PIN ещё раз.'); render(); return; }
  touchParent();
  var v = e.target.type === 'checkbox' ? e.target.checked : Math.round(+e.target.value);
  update(function (s) { var set = Object.assign({}, s.settings); set[k] = v; return C.sanitize(Object.assign({}, s, { settings: set })); });
  if (e.target.type !== 'checkbox') e.target.value = state.settings[k];
  if (k === 'voice' && !v) hush();
  if (k === 'music' && !v) Music.stop(0.3);
});
document.addEventListener('keydown', function (e) { if (/^\d$/.test(e.key) && document.querySelector('.keypad') && document.activeElement.tagName !== 'INPUT') pinInput(e.key); if (e.key === 'Backspace' && document.querySelector('.keypad') && document.activeElement.tagName !== 'INPUT') pinInput('del'); });
setInterval(function () { if (ui.screen === 'parent' && ui.parentUntil && !parentOpen()) { ui.parentUntil = 0; ui.screen = null; render(); toast('Родительский режим закрыт автоматически'); } }, 15000);
document.addEventListener('visibilitychange', function () { if (!document.hidden && S && S.stream && navigator.wakeLock) { navigator.wakeLock.request('screen').then(function (w) { if (S) S.wake = w; else w.release(); }).catch(function () { }); } if (document.hidden && S && S.phase === 'go' && !S.paused) ACT['s-pause'](); });

if (!NATIVE.on && typeof location !== 'undefined' && /^https?:$/.test(location.protocol) && !/\/$|\.html?$/.test(location.pathname)) { location.replace(location.pathname + '/' + location.search + location.hash); return; }
if (window.addEventListener) window.addEventListener('pagehide', function (e) { if (e.persisted) return; try { Music.stop(0); } catch (x) { } if (S) { stopCamera(); S = null; } if (engine.lm) { try { engine.lm.close(); } catch (x) { } engine.lm = null; } });
load();
if (state.profile) { ui.tab = 'home'; ui.splash = true; }
if (NATIVE.on) {
  try { if (NATIVE.bar) { NATIVE.bar.setBackgroundColor({ color: '#3a9c39' }).catch(function () { }); NATIVE.bar.setStyle({ style: 'DARK' }).catch(function () { }); } } catch (e) { }
  try { if (NATIVE.app) NATIVE.app.addListener('backButton', function () { nativeBack(); }); } catch (e) { }
  try { if (NATIVE.app) NATIVE.app.addListener('pause', function () { if (S && S.phase === 'go' && !S.paused) ACT['s-pause'](); Music.pause(); }); } catch (e) { }
  setTimeout(function () { try { if (NATIVE.splash) NATIVE.splash.hide().catch(function () { }); } catch (e) { } }, 300);
}
function nativeBack() {
  if (S && ui.screen === 'session') { ACT['s-stop'](); return; }
  if (ui.screen === 'prep') { ACT['prep-back'](); return; }
  if (ui.screen === 'champion') { ACT['champion-back'](); return; }
  if (ui.screen === 'parent') { ACT['close-parent'](); return; }
  if (ui.screen === 'result') { ACT['result-done'](); return; }
  if (ui.menuView) { ACT['menu-view'](''); return; }
  if (!state.profile && ui.ob > 0) { if (ui.ob === 1) { ui.ob = 0; render(); } else ACT['ob-back'](); return; }
  if (ui.tab !== 'home') { ACT.tab('home'); return; }
  try { if (NATIVE.app.minimizeApp) NATIVE.app.minimizeApp(); else NATIVE.app.exitApp(); } catch (e) { }
}
if (!NATIVE.on && 'serviceWorker' in navigator && /^https?:$/.test(location.protocol) && !document.querySelector('meta[name=yz-single]')) { navigator.serviceWorker.register('sw.js').catch(function () { }); }
if (!window.isSecureContext) setTimeout(function () { toast('Откройте через localhost или https, иначе камера и PIN не заработают'); }, 800);
render();
})();
