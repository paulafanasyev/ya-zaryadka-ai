// ЯЗарядка AI: офлайн-кэш. Оболочка приложения и модель распознавания позы кэшируются после первого запуска.
var CACHE = 'yz-v26';
var SHELL = ['./', 'index.html', 'style.css', 'detector.js', 'core.js', 'app.js', 'assets/pico/pico.css', 'assets/pico/pico-templates.js', 'assets/pico/tutor.js', 'assets/pico/economy.js', 'assets/pico/voice.js', 'assets/tts/piko-tts.js', 'assets/pico/pico-chat.js', 'assets/pico/ai-settings.js', 'assets/pico/docs.js', 'assets/pico/ui.js', 'assets/pico/art/green-idle.js', 'assets/pico/art/green-talk.js', 'assets/pico/art/green-think.js', 'assets/pico/art/green-happy.js', 'assets/pico/art/green-sad.js', 'assets/pico/art/blue-idle.js', 'assets/pico/art/blue-talk.js', 'assets/pico/art/blue-think.js', 'assets/pico/art/blue-happy.js', 'assets/pico/art/blue-sad.js', 'assets/pico/pico-live.js', 'assets/pico/learning-data.js', 'assets/pico/coloring-library.js', 'assets/coloring/catalog.json', 'assets/champions/champions.js', 'assets/champions/avatar-stage.js', 'assets/champions/gurny/portrait.jpg', 'assets/champions/gurny/palette.json', 'assets/pico/exercises.json', 'bg-green.jpg', 'bg-lines.png', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'fonts/Montserrat.woff2', 'fonts/Jost.woff2'];
function prefetchColoring(cache) {
  return fetch('assets/coloring/catalog.json').then(function (r) {
    if (!r.ok) throw new Error('Coloring catalog unavailable');
    return r.json();
  }).then(function (catalog) {
    var urls = (catalog.items || []).map(function (item) { return 'assets/coloring/openclipart/' + item.id + '.svg'; });
    var chain = Promise.resolve();
    for (var i = 0; i < urls.length; i += 10) {
      (function (batch) {
        chain = chain.then(function () { return cache.addAll(batch).catch(function () { /* оставляем приложение доступным даже при частичном сетевом сбое */ }); });
      })(urls.slice(i, i + 10));
    }
    return chain;
  }).catch(function () { /* раскраски можно скачать позднее, оболочка приложения запускается и без них */ });
}
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return c.addAll(SHELL).then(function () { return prefetchColoring(c); });
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) { e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k.indexOf('yz-') === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); })); });
self.addEventListener('fetch', function (e) {
  var u = new URL(e.request.url);
  if (e.request.method === 'HEAD' && u.origin === location.origin) {
    e.respondWith(fetch(e.request).catch(function () { return caches.match(u.href, { ignoreSearch: true }).then(function (hit) { return hit ? new Response(null, { status: 200, headers: hit.headers }) : new Response(null, { status: 504 }); }); }));
    return;
  }
  if (e.request.method !== 'GET') return;
  var cdn = /(^|\.)jsdelivr\.net$|storage\.googleapis\.com$|fonts-disabled$/.test(u.hostname);
  if (u.origin === location.origin) {
    e.respondWith(fetch(e.request).then(function (r) { if (r.ok) { var c = r.clone(); caches.open(CACHE).then(function (ca) { ca.put(e.request, c); }); } return r; }).catch(function () { return caches.match(e.request, { ignoreSearch: true }); }));
  } else if (cdn) {
    e.respondWith(caches.match(e.request).then(function (hit) { return hit || fetch(e.request).then(function (r) { if (r.ok) { var c = r.clone(); caches.open(CACHE).then(function (ca) { ca.put(e.request, c); }); } return r; }); }));
  }
});
