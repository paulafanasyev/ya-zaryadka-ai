// Новый Пико везде: в шапке, на главной, на зарядке, в результатах, в меню Пико и в окне «Спроси Пико».
// app.js рисует Пико как <svg class="piko" data-state="idle|speaking|thinking|happy|error" data-skin="green|blue">.
// Здесь содержимое такого svg заменяется картинкой нового Пико, а настроение (data-state) меняет картинку и анимацию.
// Ещё здесь: разделы «Творчество» и «Математика» на главной, документы в меню, без устаревшего текста про MediaPipe.
(function () {
  'use strict';
  var A = window.PicoArt; if (!A || !A.green || !A.green.idle || !A.blue || !A.blue.idle || typeof document === 'undefined') return;
  ['talk', 'think', 'happy', 'sad'].forEach(function (m) { ['green', 'blue'].forEach(function (k) { if (!A[k][m]) A[k][m] = A[k].idle; }); });
  var NS = 'http://www.w3.org/2000/svg', XL = 'http://www.w3.org/1999/xlink';
  var MAP = { idle: 'idle', speaking: 'talk', thinking: 'think', happy: 'happy', error: 'sad' };
  function curSkin() { try { var s = JSON.parse(localStorage.getItem(window.YZCore ? window.YZCore.STORAGE_KEY : '') || 'null'); return s && s.settings && s.settings.skin === 'blue' ? 'blue' : 'green'; } catch (e) { return 'green'; } }
  function skin(k) { return k === 'blue' || k === 'green' ? k : curSkin(); }
  function src(mood, k) { var m = MAP[mood] || (A.green[mood] ? mood : 'idle'); return A[skin(k)][m][1]; }
  A.src = src;

  var css = document.createElement('style');
  css.textContent =
    'svg.piko.pk-new{overflow:visible}' +
    'svg.pk-new .pk-wrap{transform-box:fill-box;transform-origin:50% 100%;animation:pkIdle 3.2s ease-in-out infinite}' +
    'svg.pk-new[data-pk=talk] .pk-wrap{animation:pkTalk .55s ease-in-out infinite}' +
    'svg.pk-new[data-pk=think] .pk-wrap{animation:pkThink 2.4s ease-in-out infinite}' +
    'svg.pk-new[data-pk=happy] .pk-wrap{animation:pkHappy .9s cubic-bezier(.3,1.5,.5,1) infinite}' +
    'svg.pk-new[data-pk=sad] .pk-wrap{animation:pkSad 2.6s ease-in-out infinite}' +
    '@keyframes pkIdle{0%,100%{transform:translateY(0) scale(1,1)}50%{transform:translateY(-3%) scale(1.015,.985)}}' +
    '@keyframes pkTalk{0%,100%{transform:translateY(0) rotate(0)}25%{transform:translateY(-3%) rotate(-2deg)}75%{transform:translateY(-1%) rotate(2deg)}}' +
    '@keyframes pkThink{0%,100%{transform:rotate(-3deg)}50%{transform:rotate(3deg)}}' +
    '@keyframes pkHappy{0%,100%{transform:translateY(0) scale(1)}40%{transform:translateY(-9%) scale(1.03,.97)}}' +
    '@keyframes pkSad{0%,100%{transform:translate(0,0)}50%{transform:translate(-2%,1%)}}' +
    '.pk-mini{display:block;width:100%;height:100%;object-fit:contain;transform-origin:50% 100%;animation:pkIdle 3s ease-in-out infinite}' +
    '.yz-fab .pk-mini{width:40px;height:40px;margin:-6px auto 0}' +
    '.yz-say .pk-say{width:54px;height:62px;flex:none}' +
    '.yz-say .pk-say .pk-mini{animation:pkTalk .9s ease-in-out infinite}' +
    '#pk-head .pk-head{width:34px;height:40px;margin:-8px 0 -6px}' +
    '#pk-log .pk-pico{position:relative;margin-left:38px}' +
    '#pk-log .pk-pico::before{content:"";position:absolute;left:-38px;bottom:0;width:30px;height:36px;background:var(--pk-face) center bottom/contain no-repeat}' +
    '@media (prefers-reduced-motion:reduce){svg.pk-new .pk-wrap,.pk-mini{animation:none!important}}';
  document.head.appendChild(css);
  function setFace() { document.documentElement.style.setProperty('--pk-face', 'url("' + src('idle') + '")'); }
  setFace();

  function paint(svg) {
    var st = svg.getAttribute('data-state') || 'idle', k = svg.getAttribute('data-skin'), m = MAP[st] || 'idle', key = skin(k) + ':' + m;
    if (svg.__pk === key) return; svg.__pk = key;
    var img = svg.querySelector('image.pk-img');
    if (!img) {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var g = document.createElementNS(NS, 'g'); g.setAttribute('class', 'pk-wrap');
      img = document.createElementNS(NS, 'image'); img.setAttribute('class', 'pk-img');
      img.setAttribute('x', '-10'); img.setAttribute('y', '-8'); img.setAttribute('width', '140'); img.setAttribute('height', '132'); img.setAttribute('preserveAspectRatio', 'xMidYMax meet');
      g.appendChild(img); svg.appendChild(g); svg.classList.add('pk-new');
    }
    var u = src(st, k); img.setAttribute('href', u); try { img.setAttributeNS(XL, 'xlink:href', u); } catch (e) { /* ignore */ }
    svg.setAttribute('data-pk', m);
  }
  function mini(mood, cls) { var i = document.createElement('img'); i.className = 'pk-mini'; i.alt = ''; i.setAttribute('aria-hidden', 'true'); i.src = src(mood); var w = document.createElement('span'); w.className = cls; w.appendChild(i); return w; }

  // разделы «Творчество» и «Математика» на главной
  function sections(main) {
    var card = main.querySelector('.say-card'); if (!card || main.querySelector('.pk-sections')) return;
    var box = document.createElement('div'); box.className = 'pk-sections';
    box.innerHTML = '<div class="st-row"><h2 class="sec">Творчество и Математика</h2></div><div class="duo">' +
      '<button class="tile lg pk-sec" data-pk-open="draw"><span class="ti" style="font-size:1.6rem">🎨</span><b>Творчество</b><span>Рисуем с Пико по шагам</span></button>' +
      '<button class="tile lg pk-sec" data-pk-open="math"><span class="ti" style="font-size:1.6rem">➗</span><b>Математика</b><span>Тренировка и помощь с домашкой</span></button></div>';
    card.parentNode.insertBefore(box, card.nextSibling);
  }
  // меню: «Информация» и «О приложении» показывали одно и то же. Вместо дубля: документы.
  function menu(main) {
    var row = main.querySelector('.mrow[data-i="2"][data-arg="about"]'); if (!row) return;
    var mk = function (r, which, title) { r.setAttribute('data-act', 'yz-doc'); r.setAttribute('data-arg', which); var t = r.querySelector('span:last-child'); if (t) t.textContent = title; return r; };
    var two = row.cloneNode(true); two.setAttribute('data-i', '2b');
    mk(row, 'privacy', 'Политика конфиденциальности'); mk(two, 'terms', 'Пользовательское соглашение');
    row.parentNode.insertBefore(two, row.nextSibling);
  }
  function about(main) {
    main.querySelectorAll('p.hint').forEach(function (p) { if (/MediaPipe/.test(p.textContent)) p.textContent = 'Пико распознаёт позу прямо на устройстве. Видео и фото не записываются и никуда не отправляются. Микрофон не используется.'; });
    var h = main.querySelector('.hdr-t'); if (h && h.textContent === 'О приложении' && !main.querySelector('.pk-docs')) {
      var c = main.querySelector('.page .card'); if (c) { var d = document.createElement('div'); d.className = 'row pk-docs'; d.style.flexWrap = 'wrap'; d.innerHTML = '<button class="btn-soft sm" data-act="yz-doc" data-arg="privacy">Политика конфиденциальности</button><button class="btn-soft sm" data-act="yz-doc" data-arg="terms">Пользовательское соглашение</button>'; c.appendChild(d); }
    }
  }
  function decorate(root) {
    if (root.querySelectorAll) root.querySelectorAll('svg.piko').forEach(paint);
    if (root.matches && root.matches('svg.piko')) paint(root);
    var main = document.getElementById('main');
    if (main) { sections(main); menu(main); about(main); }
    document.querySelectorAll('.yz-say > i').forEach(function (i) { i.parentNode.replaceChild(mini('speaking', 'pk-say'), i); });
    var fab = document.querySelector('.yz-fab > span:not(.pk-fab)'); if (fab) fab.parentNode.replaceChild(mini('idle', 'pk-fab'), fab);
    var hd = document.getElementById('pk-head'); if (hd && !hd.querySelector('.pk-head')) hd.insertBefore(mini('idle', 'pk-head'), hd.firstChild);
  }
  var busy = false;
  new MutationObserver(function (ms) {
    if (busy) return; busy = true;
    try {
      ms.forEach(function (m) {
        if (m.type === 'attributes') { if (m.target.matches && m.target.matches('svg.piko')) paint(m.target); }
        else m.addedNodes.forEach(function (n) { if (n.nodeType === 1) decorate(n); });
      });
    } finally { busy = false; }
  }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-state', 'data-skin'] });
  decorate(document);

  // документы: открываются поверх, «Назад» просто закрывает
  function openDoc(which) {
    if (!window.PicoUI || !window.PicoUI.openDoc) return;
    window.PicoUI.openDoc(which);
    var b = document.querySelector('.yzo .round-back'); if (b) { var nb = b.cloneNode(true); b.parentNode.replaceChild(nb, b); nb.addEventListener('click', function () { window.PicoUI.close(); }); }
  }
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-pk-open],[data-act="yz-doc"],[data-act="ob-privacy"]'); if (!t) return;
    var U = window.PicoUI; if (!U) return;
    var op = t.getAttribute('data-pk-open'), act = t.getAttribute('data-act');
    if (op) { e.stopPropagation(); if (op === 'draw') U.openDraw(); else U.openMath(); return; }
    e.preventDefault(); e.stopPropagation();
    openDoc(act === 'ob-privacy' ? 'privacy' : t.getAttribute('data-arg') === 'terms' ? 'terms' : 'privacy');
  }, true);
  // смена скина: картинки в чате и мини-Пико тоже
  setInterval(function () { var k = curSkin(); if (k !== A._skin) { A._skin = k; setFace(); document.querySelectorAll('.pk-mini').forEach(function (i) { i.src = src(i.closest('.pk-say') ? 'speaking' : 'idle'); }); } }, 1500);
})();
