// Экраны Пико поверх приложения: кнопка «Пико», магазин целей, кабинет родителя (цены в рублях, курс, голос),
// уроки рисования и репетитор по математике. Грузится после app.js. app.js держит состояние в памяти,
// поэтому изменения (новая цель, работа на проверку) ставятся в очередь и применяются перезапуском приложения.
(function () {
  'use strict';
  if (typeof document === 'undefined' || !window.YZCore || !window.YZShop || !window.YZTutor) return;
  var C = window.YZCore, E = window.YZShop, T = window.YZTutor, LS = window.localStorage, GAL = 'yz_gallery_v1';
  function st() { try { return JSON.parse(LS.getItem(C.STORAGE_KEY) || 'null'); } catch (e) { return null; } }
  /** Состояние с уже запланированными изменениями (их приложение увидит после перезапуска). */
  function preview() { var s = st(), q = []; try { q = JSON.parse(LS.getItem(E.PATCH_KEY) || '[]') || []; } catch (e) { q = []; } q.forEach(function (op) { s = E.applyOp(s, op)[0]; }); return s; }
  function h(tag, p, kids) {
    var n = document.createElement(tag); p = p || {};
    Object.keys(p).forEach(function (k) {
      if (k === 'text') n.textContent = p[k]; else if (k === 'on') Object.keys(p.on).forEach(function (ev) { n.addEventListener(ev, p.on[ev]); });
      else if (k === 'class') n.className = p[k]; else if (p[k] !== false && p[k] != null) n.setAttribute(k, p[k] === true ? '' : p[k]);
    });
    (kids || []).forEach(function (c) { if (c != null && c !== false) n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return n;
  }
  // Потолок 40 ♥ в день: дни тестов и «марафонов» не должны делать дорогие подарки «почти бесплатными».
  E.earnRate = (function (f) { return function (st0, now) { var r = f(st0, now); r.perDay = Math.min(40, r.perDay); return r; }; })(E.earnRate);
  function toast(msg) { var old = document.querySelector('.toast'); if (old) old.remove(); var el = h('div', { class: 'toast', role: 'status', text: msg }); document.body.appendChild(el); setTimeout(function () { el.remove(); }, 3200); }
  window.PicoToast = toast;
  function speak(text) { var s = st(); if (!s || !s.settings || s.settings.voice === false) return; var v = window.PikoBundledTTS; if (v && v.speak) { try { v.stop && v.stop(); } catch (e) { /* ignore */ } v.speak(text).catch(function () { /* субтитры остаются на экране */ }); } }
  function hush() { var v = window.PikoBundledTTS; try { v && v.stop && v.stop(); } catch (e) { /* ignore */ } }
  var shell = document.getElementById('shell') || document.body, cur = null, dirty = false, cleanup = null;
  function clean() { if (cleanup) { try { cleanup(); } catch (e) { /* ignore */ } cleanup = null; } }
  function close() { hush(); clean(); if (cur) { cur.remove(); cur = null; } if (dirty) { dirty = false; location.reload(); } }
  function screen(title, body, opts) {
    clean(); if (cur) cur.remove();
    var back = h('button', { class: 'round-back', 'aria-label': 'Назад', on: { click: function () { opts && opts.back ? opts.back() : close(); } } }, ['←']);
    back.style.fontSize = '1.6rem';
    cur = h('div', { class: 'yzo', role: 'dialog', 'aria-modal': 'true', 'aria-label': title }, [h('div', { class: 'yzo-h' }, [back, h('h2', { text: title }), opts && opts.right]), h('div', { class: 'yzo-b' }, body)]);
    shell.appendChild(cur); return cur;
  }
  function apply(op) { var ok = E.queuePatch(LS, op); if (!ok) toast('На телефоне закончилась память для приложения. Удалите старые рисунки и попробуйте ещё раз.'); return ok; }
  /** Открыть ссылку магазина во внешнем браузере (в приложении на Android навигация наружу уходит в браузер). */
  function openUrl(url) { var Cap = window.Capacitor, B = Cap && Cap.Plugins && Cap.Plugins.Browser; if (B && B.open) return B.open({ url: url }); if (Cap && Cap.isNativePlatform && Cap.isNativePlatform()) { location.href = url; return; } var w = window.open(url, '_blank', 'noopener'); if (!w) location.href = url; }
  function reloadSoon() { setTimeout(function () { location.reload(); }, 300); }
  function coin(t) { return h('span', { class: 'coin', text: t }); }
  function plural(n, a, b, c) { return E.plural(n, a, b, c); }

  // ---------- кнопка «Пико» и меню ----------
  var fab = h('button', { class: 'yz-fab', 'aria-label': 'Пико: рисуем, математика, магазин', on: { click: function () { openHub(); } } }, [h('span', { text: '🤖' }), 'Пико']);
  shell.appendChild(fab);
  setInterval(function () {
    var s = st(), tabs = document.getElementById('tabs');
    fab.hidden = !(s && s.profile) || !tabs || tabs.hidden || !!cur || !!document.querySelector('.sess') || !!document.querySelector('#pk-panel.on');
  }, 600);
  function openHub() {
    var s = st(); if (!s || !s.profile) return;
    var tile = function (em, t, sub, fn) { return h('button', { class: 'yz-tile', on: { click: fn } }, [h('i', { text: em }), h('b', { text: t }), h('span', { text: sub })]); };
    screen('Привет, ' + s.profile.name + '!', [
      h('div', { class: 'yz-say' }, [h('i', { text: '🤖' }), 'Чем займёмся? Я помогу нарисовать картинку, решить пример или выбрать подарок, на который ты будешь копить.']),
      h('div', { class: 'yz-tiles' }, [
        tile('🎨', 'Рисуем', 'Пошаговые картинки и свободный рисунок', function () { openDraw(); }),
        tile('🖍️', 'Раскраски', '100 рисунков по возрасту и темам', function () { openColoringGallery(); }),
        tile('🎓', 'Школа рисования', 'От простых форм до академического рисунка', function () { openArtSchool(); }),
        tile('₽', 'Финансовая грамотность', 'Учимся планировать деньги и понимать экономику', function () { openFinance(); }),
        tile('➗', 'Математика', 'Тренировка и помощь с домашкой', function () { openMath(); }),
        tile('🎁', 'Магазин целей', 'Выбери настоящий подарок', function () { openShop(); }),
        tile('💬', 'Спроси Пико', 'Вопросы и уроки (нужен интернет)', function () { close(); var b = document.getElementById('pk-btn'); if (b) b.click(); })
      ]),
      docLinks()
    ]);
    speak('Чем займёмся? Рисуем, математика или выберем подарок?');
  }

  // ---------- магазин для ребёнка ----------
  function shopItems(cfg) { return E.CATALOG.concat(cfg.custom).filter(function (i) { return cfg.hidden.indexOf(i.id) < 0; }); }
  function openShop(cat) {
    var s = st(); if (!s) return;
    var cfg = E.loadCfg(LS), er = E.earnRate(s), have = s.hearts || 0;
    var mine = (s.goals || []).filter(function (g) { return /^shop-/.test(g.id); });
    var childGoals = mine.filter(function (g) { return cfg.byChild.indexOf(g.id) >= 0; }).length;
    var chips = h('div', { class: 'seg' }, [['all', 'Все']].concat(E.CATS).map(function (c) { return h('button', { 'aria-pressed': String((cat || 'all') === c[0]), text: c[1], on: { click: function () { openShop(c[0]); } } }); }));
    var TIERS = [[7, '⚡ Быстрые радости', 'накопишь меньше чем за неделю'], [31, '🎁 Цели на месяц', 'от недели до месяца'], [92, '🚀 Большие цели', 'от одного до трёх месяцев'], [1e9, '🌟 Большая мечта', 'копить долго, больше трёх месяцев. Можно копить всей семьёй!']];
    var rows = shopItems(cfg).filter(function (i) { return !cat || cat === 'all' || i.c === cat; }).map(function (it) { var pr = E.itemHearts(cfg, it); return { it: it, price: pr, days: E.daysToGoal(pr, have, er.perDay) }; })
      .sort(function (a, b) { return a.price - b.price; });
    var list = [];
    TIERS.forEach(function (t, ti) {
      var lo = ti ? TIERS[ti - 1][0] : -1, part = rows.filter(function (r) { return r.days > lo && r.days <= t[0]; });
      if (!part.length) return;
      list.push(h('div', { class: 'yz-tier' }, [h('b', { text: t[1] }), h('span', { class: 'hint', text: t[2] })]));
      part.forEach(function (r) {
        var it = r.it, price = r.price, gid = E.goalId(it), isGoal = (s.goals || []).some(function (g) { return g.id === gid; });
        var btn = isGoal ? h('span', { class: 'pill ok', text: s.selectedGoalId === gid ? 'моя цель' : 'уже в целях' })
          : childGoals >= 3 ? h('span', { class: 'hint', text: 'Сначала накопи на одну из своих целей' })
            : h('button', { class: 'btn-green sm', text: 'Хочу копить!', on: { click: function () { confirmWish(it, price); } } });
        list.push(h('div', { class: 'yz-item' }, [h('div', { class: 'yz-em', text: it.e || '🎁' }), h('div', { class: 'grow' }, [h('b', { text: it.t }),
          h('span', { class: 'yz-price', text: price + ' ♥ · ' + E.daysText(r.days) }),
          h('div', { class: 'pbar' }, [h('i', { style: 'width:' + Math.min(100, have / price * 100) + '%' })]), btn])]));
      });
    });
    screen('Магазин целей', [
      h('div', { class: 'yz-bal' }, [coin('♥ ' + have), coin('⚡ ' + (s.lightning || 0)), coin('в Копилке ' + (s.piggy || 0))]),
      h('p', { class: 'hint', text: 'Ты получаешь примерно ' + er.perDay + ' ♥ в день. Чем дороже подарок, тем дольше копить: мороженое можно получить за пару дней, а велосипед за несколько месяцев. Выбери до трёх целей, а когда накопишь, нажми «Попросить» в «Наградах».' + (s.lightning ? ' Молнии меняются на Сердца в «Наградах».' : '') }),
      chips].concat(list.length ? list : [h('p', { class: 'empty', text: 'Здесь пока пусто.' })]));
  }
  function confirmWish(it, price) {
    screen('Новая цель', [
      h('div', { class: 'yz-item' }, [h('div', { class: 'yz-em', text: it.e || '🎁' }), h('div', { class: 'grow' }, [h('b', { text: it.t }), h('span', { class: 'yz-price', text: price + ' ♥' })])]),
      h('p', { text: 'Сделать «' + it.t + '» своей целью? Родитель увидит её в своём кабинете. Приложение перезапустится на секунду.' }),
      h('button', { class: 'btn-green wide', text: 'Да, копим!', on: { click: function () {
        var cfg = E.loadCfg(LS), gid = E.goalId(it); if (cfg.byChild.indexOf(gid) < 0) cfg.byChild.push(gid); if (!E.saveCfg(LS, cfg)) { toast('Не хватает памяти телефона.'); return; }
        if (apply({ type: 'goal-add', id: gid, title: it.t, price: price, rub: E.itemRub(E.loadCfg(LS), it), select: true })) reloadSoon();
      } } }),
      h('button', { class: 'btn-ghost wide', text: 'Выбрать другое', on: { click: function () { openShop(); } } })
    ]);
    speak('Копим на ' + it.t + '? Нужно ' + price + ' сердечек.');
  }

  // ---------- кабинет родителя: рубли, курс, цели, каталог, голос ----------
  var parentUntil = 0;
  // Кабинет живёт, только пока приложение само в родительском режиме (после PIN) и не истёк таймер.
  function hostParentActive() { var m = document.getElementById('main'), t = m && m.querySelector('.topbar b'); return !!(t && /Родительский режим/.test(t.textContent)); }
  function parentOk() { return Date.now() <= parentUntil && hostParentActive(); }
  window.PicoParent = { unlocked: parentOk };
  setInterval(function () { if (cur && cur.yzParent && !parentOk()) { parentUntil = 0; close(); toast('Кабинет родителя закрыт. Откройте его снова через PIN.'); } }, 1000);
  function guard(fn) { return function () { if (!parentOk()) { parentUntil = 0; close(); toast('Родительский режим закрыт. Откройте его снова через PIN.'); return; } parentUntil = Math.max(parentUntil, Date.now() + 5 * 60 * 1000); fn.apply(this, arguments); }; }
  function openParent(tab) {
    if (!parentOk()) { close(); toast('Родительский режим закрыт. Откройте его снова через PIN.'); return; }
    var s = preview(); if (!s) return;
    var cfg = E.loadCfg(LS), er = E.earnRate(s), rate = cfg.rate;
    tab = tab || 'goals';
    var seg = h('div', { class: 'seg' }, [['goals', 'Цели ребёнка'], ['shop', 'Каталог'], ['money', 'Курс и бюджет'], ['voice', 'Голос Пико'], ['chat', 'Спроси Пико'], ['docs', 'Документы']].map(function (t) { return h('button', { 'aria-pressed': String(tab === t[0]), text: t[1], on: { click: guard(function () { openParent(t[0]); }) } }); }));
    var body = [h('div', { class: 'yz-note' }, [h('b', { text: 'Сердца — это игровые баллы, а не деньги. ' }), 'Приложение не принимает оплату и ничего не заказывает. Когда ребёнок накопит и попросит подарок, вы сами покупаете его за свои рубли (ссылки на магазины — для удобства) и подтверждаете запрос в «Запросах», после чего Сердца списываются.']), seg, dirty ? h('div', { class: 'yz-note', text: 'Изменения применятся, когда вы закроете кабинет (приложение перезапустится на секунду).' }) : null];
    var pendRub = (s.requests || []).filter(function (r) { return r.kind === 'reward' && r.status === 'pending'; });
    if (tab === 'goals') {
      if (pendRub.length) body.push(h('div', { class: 'yz-note' }, [h('b', { text: 'Ребёнок накопил и просит: ' }), pendRub.map(function (r) { var ri2 = /^shop-/.test(r.goalId || '') ? E.findItem(cfg, String(r.goalId).slice(5)) : null; return r.title + ' (' + r.amount + ' ♥' + (ri2 && ri2.kind === 'time' ? ', бесплатно для бюджета' : ' ≈ ' + E.rubFor(r.amount, rate) + ' ₽') + ')'; }).join(', ') + '. Купите подарок и подтвердите запрос в разделе «Запросы» — Сердца спишутся.']));
      (s.goals || []).forEach(function (g) {
        var it = /^shop-/.test(g.id) ? E.findItem(cfg, g.id.slice(5)) : null, links = it ? E.buyLinks(it) : [];
        var req = pendRub.some(function (r) { return r.goalId === g.id; });
        body.push(h('div', { class: 'yz-item' }, [h('div', { class: 'yz-em', text: it ? it.e : '🎯' }), h('div', { class: 'grow' }, [
          h('b', { text: g.title + (s.selectedGoalId === g.id ? ' · выбрана ребёнком' : '') }),
          h('span', { class: 'yz-rub', text: it && it.kind === 'time' ? g.price + ' ♥ · бесплатно для бюджета: ваше время вместе' : g.price + ' ♥ ≈ ' + E.rubFor(g.price, rate) + ' ₽' + (g.rub ? ' · цена при выборе: ' + g.rub + ' ₽' : '') }),
          h('span', { class: 'hint', text: 'Накоплено ' + Math.min(s.hearts || 0, g.price) + ' из ' + g.price + ' ♥ · ' + E.daysText(E.daysToGoal(g.price, s.hearts, er.perDay)) + (cfg.byChild.indexOf(g.id) >= 0 ? ' · выбрал ребёнок' : '') }),
          req ? h('span', { class: 'pill wait', text: 'ребёнок просит этот подарок' }) : null,
          links.length ? h('div', { class: 'yz-row' }, links.map(function (l) { return h('button', { class: 'btn sm soft', text: 'Купить: ' + l[0], on: { click: guard(function () { openUrl(l[1]); }) } }); })) : null,
          h('div', { class: 'yz-row' }, [h('button', { class: 'btn sm danger', text: 'Убрать цель', disabled: req, on: { click: guard(function () { if (apply({ type: 'goal-remove', id: g.id })) { dirty = true; openParent('goals'); } }) } })])])]));
      });
      if (!(s.goals || []).length) body.push(h('p', { class: 'empty', text: 'Целей пока нет. Выберите подарок в «Каталоге».' }));
      var nt = h('input', { type: 'text', class: 'yz-in wide', placeholder: 'Свой подарок, например «Поход в парк»', maxlength: '40' }), nr = h('input', { type: 'number', class: 'yz-in', placeholder: '₽', min: '1', max: String(Math.min(E.MAX_RUB, 99999 * rate)) });
      body.push(h('div', { class: 'panel stack g8' }, [h('b', { text: 'Свой подарок' }), nt, h('div', { class: 'yz-row' }, [nr, h('span', { class: 'hint', text: '₽ → в Сердцах по курсу 1 ♥ = ' + rate + ' ₽' })]),
        h('button', { class: 'btn', text: 'Добавить цель', on: { click: guard(function () {
          var t = nt.value.trim().slice(0, 40), r = Math.round(+nr.value), max = Math.min(E.MAX_RUB, 99999 * rate);
          if (!t || !(r > 0)) { toast('Укажите название и цену в рублях.'); return; }
          if (r > max) { toast('Слишком дорого для одной цели: не больше ' + max + ' ₽ при текущем курсе.'); return; }
          var c2 = E.loadCfg(LS); if (c2.custom.length >= 30) { toast('Своих подарков уже 30 — удалите ненужные цели.'); return; }
          var id = 'own' + Date.now().toString(36); c2.custom.push({ id: id, t: t, e: '🎁', rub: r, c: 'fun', kind: 'treat' }); if (!E.saveCfg(LS, c2)) { toast('Не хватает памяти телефона, подарок не сохранён.'); return; }
          if (apply({ type: 'goal-add', id: 'shop-' + id, title: t, price: E.heartsFor(r, rate), rub: r, select: false })) { dirty = true; openParent('goals'); }
        }) } })]));
    } else if (tab === 'shop') {
      body.push(h('p', { class: 'hint', text: 'Цены ориентировочные — поправьте под свой город. Ребёнок видит цену в Сердцах по курсу 1 ♥ = ' + rate + ' ₽; цена цели фиксируется, когда её выбирают. Скрытые подарки ребёнок не увидит в магазине.' }));
      E.CATALOG.concat(cfg.custom).forEach(function (it) {
        var rub = E.itemRub(cfg, it), hid = cfg.hidden.indexOf(it.id) >= 0, hearts = E.itemHearts(cfg, it);
        var inp = rub > 0 ? h('input', { type: 'number', class: 'yz-in', value: String(rub), min: '1', max: String(E.MAX_RUB), 'aria-label': 'Цена, ₽', on: { change: guard(function () { var c2 = E.loadCfg(LS), v = Math.round(+inp.value); if (v > 0 && v <= E.MAX_RUB) { c2.prices[it.id] = v; if (!E.saveCfg(LS, c2)) { toast('Не хватает памяти телефона, цена не сохранена.'); return; } openParent('shop'); } else toast('Цена от 1 до ' + E.MAX_RUB + ' ₽.'); }) } }) : null;
        body.push(h('div', { class: 'yz-item' }, [h('div', { class: 'yz-em', text: it.e || '🎁' }), h('div', { class: 'grow' }, [h('b', { text: it.t + (hid ? ' (скрыт)' : '') }),
          inp ? h('div', { class: 'yz-row' }, [inp, h('span', { class: 'yz-rub', text: '₽ = ' + hearts + ' ♥' })]) : h('span', { class: 'yz-rub', text: 'бесплатно · ' + hearts + ' ♥' }),
          h('div', { class: 'yz-row' }, [h('button', { class: 'btn sm', text: 'Сделать целью', on: { click: guard(function () { if (apply({ type: 'goal-add', id: E.goalId(it), title: it.t, price: hearts, rub: rub, select: true })) { dirty = true; toast('«' + it.t + '» станет целью ребёнка.'); openParent('shop'); } }) } }),
            h('button', { class: 'btn sm soft', text: hid ? 'Показать ребёнку' : 'Скрыть', on: { click: guard(function () { var c2 = E.loadCfg(LS); c2.hidden = hid ? c2.hidden.filter(function (x) { return x !== it.id; }) : c2.hidden.concat([it.id]); if (!E.saveCfg(LS, c2)) { toast('Не хватает памяти телефона, не сохранено.'); return; } openParent('shop'); }) } })])])]));
      });
    } else if (tab === 'money') {
      var ri = h('input', { type: 'number', class: 'yz-in', value: String(rate), min: '1', max: '100', 'aria-label': 'Рублей за одно Сердце' });
      var bi = h('input', { type: 'number', class: 'yz-in', value: cfg.budget ? String(cfg.budget) : '', placeholder: '₽', min: '0', 'aria-label': 'Бюджет в месяц' });
      body.push(h('div', { class: 'panel stack g8' }, [h('b', { text: 'Как устроена экономика' }), h('p', { class: 'small', text: 'Ребёнок получает Сердца: за зарядку 1–10 ♥ (за качество движений), за дела и привычки 1–5 ♥ после вашего подтверждения. ' + s.settings.piggyPercent + '% каждой награды уходит в Копилку — это отложенные Сердца, вывести их на баланс можно только с вашего согласия. Копилка раз в неделю приносит ' + s.settings.interestPercent + '% Молниями (бонус за терпение), 1 ⚡ = ' + s.settings.exchangeRate + ' ♥. Подарки стоят Сердца. Когда ребёнок накопил, он просит подарок, вы покупаете его за рубли и подтверждаете запрос — Сердца списываются. Совет: награждайте за самостоятельность и старание, а не за оценки и не «за любовь»; бесплатные семейные награды («Вместе с семьёй») дети ценят не меньше покупок.' })]));
      body.push(h('div', { class: 'panel stack g8' }, [h('b', { text: 'Курс: сколько рублей стоит одно Сердце' }), h('div', { class: 'yz-row' }, ['1 ♥ =', ri, '₽']),
        h('p', { class: 'small', text: 'Ребёнок зарабатывает ≈ ' + er.perDay + ' ♥ в день (' + (er.measured ? 'по данным за последние две недели' : 'типично для начала') + '). Номинально это до ≈ ' + E.monthlyBudget(er.perDay, rate) + ' ₽ в месяц, если все Сердца потратить на покупки (из них ' + s.settings.piggyPercent + '% сначала откладывается в Копилку). На деле часть копится на большие цели и уходит на бесплатные семейные награды, поэтому траты обычно меньше.' }),
        h('div', { class: 'yz-row' }, ['Мой бюджет на награды в месяц:', bi, '₽']),
        h('div', { class: 'yz-row' }, [h('button', { class: 'btn sm soft', text: 'Подобрать курс под бюджет', on: { click: guard(function () { var b = Math.round(+bi.value); if (!(b > 0)) { toast('Укажите бюджет в рублях.'); return; } ri.value = String(E.suggestRate(b, er.perDay)); toast('Курс под бюджет: 1 ♥ = ' + ri.value + ' ₽. Нажмите «Сохранить».'); }) } }),
          h('button', { class: 'btn sm', text: 'Сохранить', on: { click: guard(function () {
            var c2 = E.loadCfg(LS), nr2 = E.clampRate(ri.value); c2.rate = nr2; c2.budget = Math.max(0, Math.round(+bi.value) || 0); if (!E.saveCfg(LS, c2)) { toast('Не хватает памяти телефона, курс не сохранён.'); return; }
            toast('Курс сохранён: 1 ♥ = ' + nr2 + ' ₽. Новые цели будут считаться по нему, уже выбранные не изменятся.'); openParent('money');
          }) } })]),
        h('p', { class: 'hint', text: 'Цены уже выбранных целей при смене курса не меняются, чтобы ребёнок не потерял накопленный прогресс.' })]));
    } else if (tab === 'chat') {
      var cc = {}; try { cc = JSON.parse(LS.getItem('yz_pico_chat_v1') || '{}') || {}; } catch (e) { cc = {}; }
      var cu = h('input', { type: 'url', class: 'yz-in wide', placeholder: 'Адрес Светланы, например https://svetlana.example.ru', value: cc.url || '' });
      var ct = h('input', { type: 'password', class: 'yz-in wide', placeholder: 'Токен Пико (SVETLANA_PICO_TOKEN)', value: cc.token || '' });
      body.push(h('div', { class: 'panel stack g8' }, [h('b', { text: '«Спроси Пико» через интернет' }), h('p', { class: 'small', text: 'Необязательно: рисование и математика работают без интернета. Чат с Пико отвечает через ваш сервер Светланы в детском режиме: без готовых ответов на домашку, без денег и чужих данных.' }), cu, ct,
        h('button', { class: 'btn', text: 'Сохранить', on: { click: guard(function () {
          var u = cu.value.trim(); if (u && !/^https:\/\//.test(u) && !/^http:\/\/(localhost|127\.0\.0\.1|10\.|192\.168\.)/.test(u)) { toast('Нужен адрес https://'); return; }
          cc.url = u; cc.token = ct.value.trim(); cc.conv = null; try { LS.setItem('yz_pico_chat_v1', JSON.stringify(cc)); } catch (e) { toast('Не удалось сохранить.'); return; }
          dirty = true; toast('Сохранено. Применится, когда вы закроете кабинет.');
        }) } })]));
    } else if (tab === 'docs') {
      body.push(docLinks());
    } else {
      var vc = window.PikoVoice ? window.PikoVoice.get() : null;
      body.push(h('p', { class: 'hint', text: window.PikoVoice && window.PikoVoice.hasBundled ? 'По умолчанию используется нейросетевой голос Piper «Ирина»: он встроен в сборку, работает без интернета, текст фраз остаётся на устройстве. Можно явно выбрать голос телефона и сначала прослушать пример.' : 'В этой сборке нейросетевой голос не найден. Пико не будет незаметно включать роботизированный голос браузера: текстовые подсказки останутся доступны. Проверьте обновление сборки или выберите голос телефона вручную.' }));
      var box = h('div', { class: 'stack g8' }, [h('p', { class: 'hint', text: 'Ищу голоса на телефоне…' })]); body.push(box);
      if (window.PikoVoice) window.PikoVoice.voices().then(function (list) {
        box.textContent = '';
        var row = function (title, sub, c) {
          var on = vc && vc.mode === c.mode && (c.mode !== 'system' || vc.voice === c.voice);
          return h('div', { class: 'yz-item' }, [h('div', { class: 'grow' }, [h('b', { text: title + (on ? ' ✓' : '') }), h('span', { class: 'hint', text: sub }), h('div', { class: 'yz-row' }, [
            h('button', { class: 'btn sm soft', text: '▶ Прослушать', on: { click: function () { window.PikoVoice.test(c.mode === 'auto' ? { mode: window.PikoVoice.auto() ? 'system' : 'irina', voice: window.PikoVoice.auto() && window.PikoVoice.auto().id } : c).catch(function () { toast('Этот голос не заработал на телефоне.'); }); } } }),
            h('button', { class: 'btn sm', text: on ? 'Выбран' : 'Выбрать', disabled: on, on: { click: guard(function () { window.PikoVoice.set(Object.assign({}, vc, c)); toast('Голос Пико: ' + title); openParent('voice'); }) } })])])]);
        };
        if (window.PikoVoice.hasBundled) box.appendChild(row('Ирина', 'встроенный женский голос, без интернета', { mode: 'irina', voice: '' }));
        var rest = list.filter(function (v) { return !v.female; });
        list.filter(function (v) { return v.female; }).forEach(function (v) { box.appendChild(row(v.name, 'женский · ' + (v.local ? 'без интернета' : 'нужен интернет'), { mode: 'system', voice: v.id })); });
        if (rest.length) { var more = h('button', { class: 'btn sm ghost', text: 'Показать остальные голоса (' + rest.length + ')', on: { click: function () { more.remove(); rest.forEach(function (v) { box.appendChild(row(v.name, (v.male ? 'мужской' : 'пол не указан') + ' · ' + (v.local ? 'без интернета' : 'нужен интернет'), { mode: 'system', voice: v.id })); }); } } }); box.appendChild(more); }
        if (!list.length) box.appendChild(h('p', { class: 'hint', text: 'Русских голосов телефона не нашлось. Их можно установить: Настройки → Специальные возможности → Синтез речи → Синтезатор речи Google → Русский.' }));
      });
    }
    screen('Подарки и цели', body.filter(Boolean)).yzParent = true;
  }

  // ---------- документы прямо в приложении ----------
  function docLinks() {
    return h('div', { class: 'yz-row yz-docs' }, [['privacy', 'Политика конфиденциальности'], ['terms', 'Пользовательское соглашение']].map(function (d) { return h('button', { class: 'btn sm soft', text: d[1], on: { click: function () { openDoc(d[0]); } } }); }));
  }
  function openDoc(which) {
    var D = window.YZDocs && window.YZDocs[which]; if (!D) { toast('Документ не загрузился.'); return; }
    var back = cur && cur.yzParent ? function () { openParent('docs'); } : openHub;
    screen(D.title, [h('p', { class: 'hint', text: 'Редакция от ' + D.date })].concat(D.parts.map(function (p) { return h('div', { class: 'yz-doc' }, [h('b', { text: p[0] })].concat(p.slice(1).map(function (t) { return h('p', { text: t }); }))); })), { back: back });
  }
  // Старые стандартные цели (Мороженое 30 ♥, Книга 80 ♥, Кино 150 ♥, Игра 250 ♥) дублировали магазин и считались не по курсу.
  // Убираем их один раз, если ребёнок их не выбрал и по ним нет запроса.
  (function dropLegacyGoals() {
    try {
      if (LS.getItem('yz_legacy_goals_v1')) return;
      var s = st(); if (!s || !s.profile || !Array.isArray(s.goals)) return;
      var D = { 'goal-ice': 30, 'goal-book': 80, 'goal-cinema': 150, 'goal-game': 250 };
      s.goals.forEach(function (g) {
        var busy = s.selectedGoalId === g.id || (s.requests || []).some(function (r) { return r.goalId === g.id && r.status === 'pending'; });
        if (D[g.id] === g.price && !busy) E.queuePatch(LS, { type: 'goal-remove', id: g.id });
      });
      LS.setItem('yz_legacy_goals_v1', '1'); // применится при следующем запуске, без лишнего перезапуска
    } catch (e) { /* ignore */ }
  })();

  // ---------- рисование ----------
  var COLORS = ['#212121', '#e53935', '#ff8f00', '#ffca28', '#43a047', '#1e88e5', '#8e24aa', '#ec407a', '#8d6e63', '#ffffff'];
  function gallery() { try { var g = JSON.parse(LS.getItem(GAL) || '[]'); return Array.isArray(g) ? g.filter(function (x) { return typeof x === 'string' && /^data:image\//.test(x); }).slice(0, 6) : []; } catch (e) { return []; } }
  function openDraw() {
    var g = gallery();
    screen('Рисуем с Пико', [
      h('div', { class: 'yz-say' }, [h('i', { text: '🎨' }), 'Выбери картинку. Я покажу пунктиром, что рисовать, а ты обводи пальцем.']),
      h('div', { class: 'yz-tiles' }, T.LESSONS.map(function (l) { return h('button', { class: 'yz-tile', on: { click: function () { lesson(l, 0); } } }, [h('i', { text: l.e }), h('b', { text: l.t }), h('span', { text: l.steps.length + ' ' + plural(l.steps.length, 'шаг', 'шага', 'шагов') })]); })
        .concat([h('button', { class: 'yz-tile', on: { click: function () { lesson(null, 0); } } }, [h('i', { text: '✨' }), h('b', { text: 'Свой рисунок' }), h('span', { text: 'Рисуй что хочешь' })])])),
      g.length ? h('b', { text: 'Мои рисунки' }) : null,
      g.length ? h('div', { class: 'yz-gal' }, g.map(function (src) { return h('img', { src: src, alt: 'Мой рисунок' }); })) : null,
      h('button', { class: 'btn-green wide', text: 'Открыть 100 раскрасок', on: { click: openColoringGallery } }),
      h('button', { class: 'btn-ghost wide', text: 'Школа рисования', on: { click: openArtSchool } }),
      h('button', { class: 'btn-ghost wide', text: 'Финансовая грамотность', on: { click: openFinance } })
    ]);
    speak('Выбери картинку, и я покажу, как её нарисовать.');
  }
  function lesson(l, stepIdx) {
    var strokes = [], color = l ? l.steps[0].c : COLORS[0], size = 8, eraser = false;
    var wrap = h('div', { class: 'yz-canvas' }), guide = h('canvas'), draw = h('canvas'); wrap.appendChild(guide); wrap.appendChild(draw);
    var say = h('div', { class: 'yz-say' }, [h('i', { text: l ? l.e : '✨' }), h('span', { text: '' })]);
    var pal = h('div', { class: 'yz-pal' });
    var nav = h('div', { class: 'yz-row' });
    function setColor(c) { color = c; eraser = false; paintPal(); }
    function paintPal() {
      pal.textContent = '';
      COLORS.forEach(function (c) { var b = h('button', { 'aria-label': 'Цвет', 'aria-pressed': String(!eraser && color === c), on: { click: function () { setColor(c); } } }); b.style.background = c; pal.appendChild(b); });
      [['S', 4], ['M', 8], ['L', 16]].forEach(function (s2) { pal.appendChild(h('button', { class: 'btn sm soft', 'aria-pressed': String(size === s2[1]), text: s2[0], on: { click: function () { size = s2[1]; paintPal(); } } })); });
      pal.appendChild(h('button', { class: 'btn sm soft', 'aria-pressed': String(eraser), text: 'Ластик', on: { click: function () { eraser = true; paintPal(); } } }));
      pal.appendChild(h('button', { class: 'btn sm soft', text: '↶', 'aria-label': 'Отменить', on: { click: function () { strokes.pop(); redraw(); } } }));
    }
    function px(cv) { var r = cv.getBoundingClientRect(), d = window.devicePixelRatio || 1; return { w: Math.round(r.width * d), h: Math.round(r.height * d), d: d, r: r }; }
    function fit() { [guide, draw].forEach(function (cv) { var p = px(cv); if (cv.width !== p.w) { cv.width = p.w; cv.height = p.h; } }); paintGuide(); redraw(); }
    function shape(X, gsh, W) {
      X.beginPath();
      if (gsh.f) { X.arc(gsh.f[0] * W, gsh.f[1] * W, gsh.f[2] * W, 0, Math.PI * 2); X.fill(); return; }
      if (gsh.c) X.arc(gsh.c[0] * W, gsh.c[1] * W, gsh.c[2] * W, 0, Math.PI * 2);
      else if (gsh.e) X.ellipse(gsh.e[0] * W, gsh.e[1] * W, gsh.e[2] * W, gsh.e[3] * W, 0, 0, Math.PI * 2);
      else if (gsh.a) X.arc(gsh.a[0] * W, gsh.a[1] * W, gsh.a[2] * W, gsh.a[3] * Math.PI / 180, gsh.a[4] * Math.PI / 180);
      else if (gsh.l) gsh.l.forEach(function (p, i) { if (i) X.lineTo(p[0] * W, p[1] * W); else X.moveTo(p[0] * W, p[1] * W); });
      X.stroke();
    }
    function paintGuide() {
      var X = guide.getContext('2d'), W = guide.width; X.clearRect(0, 0, W, W); if (!l) return;
      X.lineCap = 'round'; X.lineJoin = 'round';
      l.steps.forEach(function (s2, i) {
        if (i > stepIdx) return;
        X.setLineDash(i === stepIdx ? [W / 50, W / 60] : []); X.lineWidth = i === stepIdx ? W / 120 : W / 200;
        X.strokeStyle = X.fillStyle = i === stepIdx ? 'rgba(255,143,0,.85)' : 'rgba(0,0,0,.25)';
        s2.g.forEach(function (gsh) { shape(X, gsh, W); });
      });
      X.setLineDash([]); X.fillStyle = '#43a047'; // зелёная точка — откуда начинать линию
      l.steps[stepIdx].g.forEach(function (gsh) { var p = gsh.f ? [gsh.f[0], gsh.f[1]] : gsh.l ? gsh.l[0] : gsh.c ? [gsh.c[0] + gsh.c[2], gsh.c[1]] : gsh.e ? [gsh.e[0] + gsh.e[2], gsh.e[1]] : gsh.a ? [gsh.a[0] + gsh.a[2] * Math.cos(gsh.a[3] * Math.PI / 180), gsh.a[1] + gsh.a[2] * Math.sin(gsh.a[3] * Math.PI / 180)] : null; if (!p) return; X.beginPath(); X.arc(p[0] * W, p[1] * W, W / 70, 0, Math.PI * 2); X.fill(); });
    }
    function redraw() {
      var X = draw.getContext('2d'), W = draw.width; X.clearRect(0, 0, W, W); X.lineCap = 'round'; X.lineJoin = 'round';
      strokes.forEach(function (s2) { X.globalCompositeOperation = s2.er ? 'destination-out' : 'source-over'; X.strokeStyle = s2.c; X.lineWidth = s2.w * W / 400; X.beginPath(); s2.p.forEach(function (p, i) { if (i) X.lineTo(p[0] * W, p[1] * W); else X.moveTo(p[0] * W, p[1] * W); }); if (s2.p.length === 1) X.lineTo(s2.p[0][0] * W + 0.1, s2.p[0][1] * W); X.stroke(); });
      X.globalCompositeOperation = 'source-over';
    }
    var cur2 = null;
    function pos(e) { var r = draw.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.width]; }
    draw.addEventListener('pointerdown', function (e) { e.preventDefault(); try { draw.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ } cur2 = { c: color, w: eraser ? size * 3 : size, er: eraser, step: l ? stepIdx : -1, p: [pos(e)] }; strokes.push(cur2); redraw(); });
    draw.addEventListener('pointermove', function (e) { if (!cur2) return; e.preventDefault(); cur2.p.push(pos(e)); redraw(); });
    ['pointerup', 'pointercancel'].forEach(function (ev) { draw.addEventListener(ev, function () { cur2 = null; }); });
    function stepResult(i) {
      return T.evaluateDrawingStep(l.steps[i], strokes.filter(function (stroke) { return stroke.step === i; }));
    }
    function requireStep(i) {
      var result = stepResult(i);
      if (result.pass) return true;
      toast('Пока не получилось обвести образец. Пройди по пунктирным линиям и попробуй ещё раз.');
      speak('Линии пока не совпали с образцом. Попробуй ещё раз.');
      return false;
    }
    function setStep(i) {
      stepIdx = i; nav.textContent = '';
      var text = l ? 'Шаг ' + (i + 1) + ' из ' + l.steps.length + '. ' + l.steps[i].say + ' Начинай с зелёной точки.' : 'Рисуй что хочешь! Когда закончишь, нажми «Готово».';
      say.lastChild.textContent = text; speak(l ? l.steps[i].say : 'Рисуй что хочешь!');
      if (l) setColor(l.steps[i].c);
      if (l && i > 0) nav.appendChild(h('button', { class: 'btn-soft sm', text: '← Назад', on: { click: function () { setStep(i - 1); } } }));
      if (l && i < l.steps.length - 1) nav.appendChild(h('button', { class: 'btn-green sm grow', text: 'Дальше →', on: { click: function () { if (requireStep(i)) setStep(i + 1); } } }));
      else nav.appendChild(h('button', { class: 'btn-green sm grow', text: 'Готово!', on: { click: finish } }));
      paintGuide();
    }
    function finish() {
      if (!strokes.some(function (s2) { return !s2.er; })) { toast('Сначала нарисуй хотя бы одну линию.'); return; }
      if (l) {
        for (var si = 0; si < l.steps.length; si++) {
          if (!stepResult(si).pass) {
            setStep(si);
            toast('Не все линии обведены. Вернись к подсвеченному шагу и закончи его.');
            speak('Нужно закончить каждый шаг по пунктиру. Давай попробуем ещё раз.');
            return;
          }
        }
      }
      var out = document.createElement('canvas'), N = 300; out.width = N; out.height = N; var X = out.getContext('2d');
      X.fillStyle = '#fff'; X.fillRect(0, 0, N, N); X.drawImage(draw, 0, 0, N, N);
      var g = gallery(); g.unshift(out.toDataURL('image/jpeg', 0.6));
      for (var k = Math.min(g.length, 6); k > 0; k--) { try { LS.setItem(GAL, JSON.stringify(g.slice(0, k))); break; } catch (e) { /* мало места — храним меньше */ } }
      var resultText = l
        ? 'Все ' + l.steps.length + ' шагов пройдены: нарисованные линии совпали с пунктирным образцом в пределах допуска.'
        : 'Рисунок сохранён в «Мои рисунки». Я пока не умею оценивать произвольные картинки. Покажи его родителю — он сможет посмотреть рисунок на этом устройстве.';
      var taskNote = l ? l.t + ' — все шаги обведены по образцу' : 'Свободный рисунок сохранён; требуется проверка взрослого';
      screen(l ? 'Ура, готово!' : 'Рисунок сохранён', [h('img', { src: g[0], alt: 'Мой рисунок', style: 'width:100%;border-radius:24px;box-shadow:var(--sh)' }),
        h('div', { class: 'yz-say' }, [h('i', { text: '🤖' }), resultText]),
        h('button', { class: 'btn-green wide', text: 'Показать родителю для проверки', on: { click: function () { if (apply({ type: 'task-submit', taskId: 'art-draw', note: taskNote, at: Date.now() })) reloadSoon(); } } }),
        h('button', { class: 'btn-ghost wide', text: 'Нарисовать ещё', on: { click: function () { openDraw(); } } })]);
      speak(l ? 'Все шаги рисунка пройдены по образцу. Покажи рисунок родителю.' : 'Рисунок сохранён. Я не могу оценить его автоматически. Покажи рисунок родителю.');
    }
    screen(l ? 'Рисуем: ' + l.t : 'Свой рисунок', [say, wrap, pal, nav, h('button', { class: 'btn-ghost', text: 'Начать заново', on: { click: function () { strokes = []; redraw(); } } })], { back: openDraw });
    paintPal(); requestAnimationFrame(function () { fit(); setStep(stepIdx); });
    window.addEventListener('resize', fit); cleanup = function () { window.removeEventListener('resize', fit); };
  }


  // ---------- библиотека локальных раскрасок ----------
  function openColoringGallery() {
    var profile = st() && st().profile, age = profile ? profile.age : 8;
    var catalog = null, category = 'Все', search = '', page = 0, pageSize = 12;
    var root = screen('Раскраски', [h('p', { class: 'hint', text: 'Подборка из 100 открытых SVG-рисунков. Пико подбирает уровень по возрасту, а качество свободной раскраски проверяет родитель.' })], { back: openHub });
    var body = root.querySelector('.yzo-b');
    function clear() { while (body.firstChild) body.removeChild(body.firstChild); }
    function render() {
      clear();
      if (!catalog) {
        body.appendChild(h('p', { class: 'hint', text: 'Загружаю каталог раскрасок…' }));
        return;
      }
      var categories = ['Все'].concat(Array.from(new Set(catalog.items.map(function (x) { return x.category; }))).sort());
      var select = h('select', { class: 'yz-in wide', 'aria-label': 'Тема раскраски' });
      categories.forEach(function (name) { var opt = h('option', { value: name, text: name }); if (name === category) opt.setAttribute('selected', 'selected'); select.appendChild(opt); });
      select.addEventListener('change', function () { category = select.value; page = 0; render(); });
      var find = h('input', { class: 'yz-in wide', type: 'search', placeholder: 'Найти рисунок…', value: search, 'aria-label': 'Поиск раскраски' });
      find.addEventListener('input', function () { search = find.value; page = 0; render(); });
      body.appendChild(h('div', { class: 'stack g8' }, [h('p', { class: 'hint', text: 'Подборка для возраста ' + age + ' лет · ' + catalog.items.length + ' рисунков' }), select, find]));
      var filtered = catalog.items.filter(function (item) {
        var ageOk = age >= item.minAge && age <= item.maxAge;
        var categoryOk = category === 'Все' || item.category === category;
        var textOk = !search || (item.title + ' ' + item.category).toLowerCase().indexOf(search.toLowerCase()) >= 0;
        return ageOk && categoryOk && textOk;
      });
      if (!filtered.length) {
        body.appendChild(h('p', { class: 'empty', text: 'Для этого фильтра рисунков нет. Выбери другую тему или очисти поиск.' }));
        return;
      }
      var totalPages = Math.ceil(filtered.length / pageSize);
      page = Math.max(0, Math.min(page, totalPages - 1));
      var grid = h('div', { class: 'yz-tiles' });
      filtered.slice(page * pageSize, (page + 1) * pageSize).forEach(function (item) {
        var card = h('button', { class: 'yz-tile', on: { click: function () { openColoringItem(item); } } }, [
          h('img', { src: 'assets/coloring/openclipart/' + item.id + '.svg', alt: item.title, loading: 'lazy', style: 'width:100%;height:120px;object-fit:contain;background:#fff;border-radius:12px' }),
          h('b', { text: item.title }),
          h('span', { text: item.category + ' · ' + item.level + ' · ' + item.minAge + '–' + item.maxAge + ' лет' })
        ]);
        grid.appendChild(card);
      });
      body.appendChild(grid);
      body.appendChild(h('p', { class: 'hint', text: 'Страница ' + (page + 1) + ' из ' + totalPages + ' · найдено ' + filtered.length }));
      body.appendChild(h('div', { class: 'yz-row' }, [
        h('button', { class: 'btn sm soft', text: '← Назад', disabled: page <= 0, on: { click: function () { page--; render(); } } }),
        h('button', { class: 'btn sm soft grow', text: 'Дальше →', disabled: page >= totalPages - 1, on: { click: function () { page++; render(); } } })
      ]));
      body.appendChild(h('p', { class: 'hint', text: 'Источник SVG: Openclipart, общественное достояние. Список источников хранится в каталоге проекта.' }));
    }
    fetch('assets/coloring/catalog.json').then(function (response) {
      if (!response.ok) throw new Error('HTTP ' + response.status);
      return response.json();
    }).then(function (data) {
      if (!data || !Array.isArray(data.items) || data.items.length < 100) throw new Error('Каталог неполный');
      catalog = data; render();
    }).catch(function () {
      clear();
      body.appendChild(h('p', { class: 'yz-note', text: 'Каталог пока не загружен. Установи последнюю сборку приложения или подключись к интернету для первой загрузки.' }));
      body.appendChild(h('button', { class: 'btn-ghost wide', text: 'Повторить', on: { click: openColoringGallery } }));
    });
  }

  function openColoringItem(item) {
    var strokes = [], current = null, color = '#e53935', size = 6, eraser = false;
    var root = screen(item.title, [
      h('p', { class: 'hint', text: 'Раскрась рисунок пальцем или мышью. Сохранённая работа останется на этом устройстве; оценку и Сердца подтверждает родитель.' })
    ], { back: openColoringGallery });
    var body = root.querySelector('.yzo-b');
    var frame = h('div', { style: 'position:relative;width:100%;aspect-ratio:1/1;background:#fff;border:1px solid #dfe5df;border-radius:16px;overflow:hidden;touch-action:none' });
    var image = h('img', { src: 'assets/coloring/openclipart/' + item.id + '.svg', alt: item.title, style: 'position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:#fff' });
    var canvas = h('canvas', { 'aria-label': 'Поле раскрашивания', style: 'position:absolute;inset:0;width:100%;height:100%;touch-action:none' });
    frame.appendChild(image); frame.appendChild(canvas);
    var palette = h('div', { class: 'yz-row', style: 'flex-wrap:wrap;gap:8px' });
    ['#e53935','#ff8f00','#ffca28','#43a047','#1e88e5','#8e24aa','#ec407a','#8d6e63','#212121','#ffffff'].forEach(function (c) {
      palette.appendChild(h('button', { class: 'btn sm soft', 'aria-label': 'Цвет ' + c, style: 'width:32px;height:32px;min-width:32px;padding:0;background:' + c + ';border:1px solid #999', on: { click: function () { color = c; eraser = false; } } }));
    });
    function geometry() {
      var rect = canvas.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
      var w = Math.max(1, Math.round(rect.width * dpr)), hgt = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== hgt) { canvas.width = w; canvas.height = hgt; redraw(); }
    }
    function redraw() {
      if (!canvas.width || !canvas.height) return;
      var ctx = canvas.getContext('2d'); ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      strokes.forEach(function (stroke) {
        if (!stroke.points.length) return;
        ctx.globalCompositeOperation = stroke.erase ? 'destination-out' : 'source-over';
        ctx.strokeStyle = stroke.color; ctx.lineWidth = stroke.size * Math.min(2, window.devicePixelRatio || 1);
        ctx.beginPath();
        stroke.points.forEach(function (p, i) { if (i) ctx.lineTo(p[0] * canvas.width, p[1] * canvas.height); else ctx.moveTo(p[0] * canvas.width, p[1] * canvas.height); });
        if (stroke.points.length === 1) ctx.lineTo(stroke.points[0][0] * canvas.width + 0.1, stroke.points[0][1] * canvas.height);
        ctx.stroke();
      });
      ctx.globalCompositeOperation = 'source-over';
    }
    function position(event) {
      var rect = canvas.getBoundingClientRect();
      return [Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)), Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height))];
    }
    canvas.addEventListener('pointerdown', function (event) { event.preventDefault(); try { canvas.setPointerCapture(event.pointerId); } catch (e) {} current = { color: color, size: eraser ? size * 4 : size, erase: eraser, points: [position(event)] }; strokes.push(current); redraw(); });
    canvas.addEventListener('pointermove', function (event) { if (!current) return; event.preventDefault(); current.points.push(position(event)); redraw(); });
    ['pointerup','pointercancel','lostpointercapture'].forEach(function (name) { canvas.addEventListener(name, function () { current = null; }); });
    palette.appendChild(h('button', { class: 'btn sm soft', text: 'Ластик', on: { click: function () { eraser = true; } } }));
    palette.appendChild(h('button', { class: 'btn sm soft', text: 'Отменить', on: { click: function () { strokes.pop(); redraw(); } } }));
    palette.appendChild(h('button', { class: 'btn sm soft', text: 'Очистить', on: { click: function () { strokes = []; redraw(); } } }));
    var sizes = h('div', { class: 'yz-row' }, [4,8,14].map(function (n) { return h('button', { class: 'btn sm soft', text: 'Кисть ' + n, on: { click: function () { size = n; eraser = false; } } }); }));
    var saveButton = h('button', { class: 'btn-green wide', text: 'Сохранить и отправить родителю на проверку', on: { click: function () {
      if (!strokes.length) { toast('Сначала добавь хотя бы один цветной штрих.'); return; }
      if (!image.complete || !image.naturalWidth) { toast('Рисунок ещё загружается. Попробуй через секунду.'); return; }
      var output = document.createElement('canvas'), N = 600; output.width = N; output.height = N;
      var ctx = output.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0,0,N,N);
      var scale = Math.min(N / image.naturalWidth, N / image.naturalHeight), iw = image.naturalWidth * scale, ih = image.naturalHeight * scale;
      ctx.drawImage(image, (N-iw)/2, (N-ih)/2, iw, ih);
      var scaleCanvas = document.createElement('canvas'); scaleCanvas.width = N; scaleCanvas.height = N;
      scaleCanvas.getContext('2d').drawImage(canvas,0,0,N,N);
      ctx.drawImage(scaleCanvas,0,0,N,N);
      var saved = gallery(); saved.unshift(output.toDataURL('image/jpeg',0.78));
      var stored = false;
      for (var count = Math.min(saved.length,6); count>0; count--) { try { LS.setItem(GAL,JSON.stringify(saved.slice(0,count))); stored=true; break; } catch(e) {} }
      if (!stored) { toast('Не хватило памяти для сохранения. Удали старые рисунки и повтори.'); return; }
      screen('Раскраска готова', [
        h('img', { src: saved[0], alt: item.title + ' — работа ребёнка', style: 'width:100%;border-radius:16px' }),
        h('div', { class: 'yz-say' }, [h('i', { text: '🤖' }), 'Работа сохранена. Пико не ставит оценку художественному качеству — родитель сможет посмотреть раскраску и подтвердить задание.']),
        h('button', { class: 'btn-green wide', text: 'Отправить родителю (+♥ после проверки)', on: { click: function () { if (apply({type:'task-submit',taskId:'art-draw',note:'Раскраска: '+item.title,at:Date.now()})) reloadSoon(); } } }),
        h('button', { class: 'btn-ghost wide', text: 'Выбрать следующую раскраску', on: { click: openColoringGallery } })
      ], { back: openColoringGallery });
    } } });
    body.appendChild(frame); body.appendChild(palette); body.appendChild(sizes); body.appendChild(saveButton);
    requestAnimationFrame(geometry);
    window.addEventListener('resize', geometry);
    cleanup = function () { window.removeEventListener('resize', geometry); };
  }

  // ---------- школа рисования: возрастной маршрут 6–17 ----------
  function openArtSchool() {
    var data = window.YZLearning, profile = st() && st().profile, age = profile ? profile.age : 8;
    if (!data || !Array.isArray(data.drawing)) { toast('Учебная программа ещё не загружена.'); return; }
    var lessons = data.drawing.filter(function (lesson) { return age >= lesson.minAge && age <= lesson.maxAge; });
    var root = screen('Школа рисования', [
      h('div', { class: 'yz-say' }, [h('i', { text: '🎓' }), 'Учимся постепенно: от простых форм до академического рисунка и собственного портфолио.'])
    ], { back: openHub });
    var body = root.querySelector('.yzo-b');
    lessons.forEach(function (lesson) {
      body.appendChild(h('button', { class: 'yz-tile', on: { click: function () { openArtLesson(lesson); } } }, [
        h('b', { text: lesson.title }), h('span', { text: lesson.level + ' · возраст ' + lesson.minAge + '–' + lesson.maxAge }),
        h('span', { text: lesson.goal })
      ]));
    });
    body.appendChild(h('div', { class: 'panel stack g8' }, [
      h('b', { text: 'Классический учебник' }),
      h('p', { class: 'hint', text: 'Edwin George Lutz, «What to Draw and How to Draw It» (1913). Электронная книга доступна на Project Gutenberg; в США обозначена как общественное достояние. Это дополнительный англоязычный первоисточник, а не официальный учебник художественной школы России.' }),
      h('button', { class: 'btn-ghost wide', text: 'Открыть учебник в Project Gutenberg', on: { click: function () { openUrl('https://www.gutenberg.org/ebooks/74518'); } } })
    ]));
    body.appendChild(h('p', { class: 'hint', text: 'После практического задания ребёнок может отправить отметку родителю. Пико не оценивает художественный стиль или талант.' }));
  }
  function openArtLesson(lesson) {
    var body = [
      h('p', { class: 'hint', text: lesson.level + ' · возраст ' + lesson.minAge + '–' + lesson.maxAge }),
      h('div', { class: 'panel stack g8' }, [h('b', { text: 'Чему научимся' }), h('p', { text: lesson.goal })]),
      h('b', { text: 'Порядок работы' })
    ];
    lesson.steps.forEach(function (step, index) { body.push(h('div', { class: 'yz-item' }, [h('b', { text: 'Шаг ' + (index + 1) }), h('span', { text: step })])); });
    body.push(h('div', { class: 'panel stack g8' }, [h('b', { text: 'Практика' }), h('p', { text: lesson.practice })]));
    body.push(h('p', { class: 'hint', text: 'Сделай работу на бумаге или в разделе «Рисуем». Результат должен посмотреть взрослый.' }));
    body.push(h('button', { class: 'btn-green wide', text: 'Отправить урок родителю (+♥ после проверки)', on: { click: function () { if (apply({type:'task-submit',taskId:'art-school',note:lesson.title,at:Date.now()})) reloadSoon(); } } }));
    screen(lesson.title, body, { back: openArtSchool });
    speak(lesson.steps[0] || lesson.goal);
  }

  // ---------- финансовая грамотность: 4–17 лет; четыре возрастные траектории ----------
  var FIN_PROGRESS_KEY = 'yz_finance_progress_v2';
  function financeProgress() {
    var p = {}; try { p = JSON.parse(LS.getItem(FIN_PROGRESS_KEY) || '{}') || {}; } catch (e) { p = {}; }
    if (!p.completed || typeof p.completed !== 'object') p.completed = {};
    if (!p.assigned || typeof p.assigned !== 'object') p.assigned = {};
    return p;
  }
  function saveFinanceProgress(p) {
    try { LS.setItem(FIN_PROGRESS_KEY, JSON.stringify(p)); return true; }
    catch (e) { toast('Не удалось сохранить прогресс на устройстве.'); return false; }
  }
  function bandDone(band, progress) {
    return band.lessons.filter(function (lesson) { return progress.completed[lesson.id] === true; }).length;
  }
  function openFinance() {
    var data = window.YZLearning, profile = st() && st().profile, age = profile ? profile.age : 8;
    var bands = data && data.financeBands;
    if (!Array.isArray(bands) || !bands.length) { toast('Возрастная программа Пико ещё не загружена.'); return; }
    var progress = financeProgress();
    if (age < 5) {
      screen('Финансы вместе с родителем', [
        h('div', { class:'yz-say' }, [h('i', { text:'🤖' }), 'Привет! До пяти лет мы знакомимся с вещами, трудом и выбором через короткие игры со взрослым. Никаких проверок и настоящих денег.']),
        h('div', { class:'panel stack g8' }, [h('b',{text:'Игра «Кто это сделал?»'}),h('p',{text:'Покажи ребёнку хлеб, игрушку или одежду. Вместе придумайте, кто помог создать эту вещь: фермер, мастер, водитель, продавец.'})]),
        h('div', { class:'panel stack g8' }, [h('b',{text:'Игра «Нужно или хочется?»'}),h('p',{text:'Покажите две картинки — например, тёплую одежду и новую игрушку. Обсудите, что необходимо сейчас, а что может подождать.'})]),
        h('p',{class:'hint',text:'Полная игровая программа начинается с 5 лет: 16 занятий по 20–25 минут.'})
      ], { back:openHub });
      speak('Давай играть вместе со взрослым. Мы будем узнавать, кто создаёт вещи и как бережно выбирать.');
      return;
    }
    var visible = [];
    if (age <= 7) {
      var starter = bands.find(function (x) { return x.id === 'finance-5-7'; });
      if (starter) visible.push(starter);
      if (age === 7 && starter && bandDone(starter, progress) === starter.count) {
        var next = bands.find(function (x) { return x.id === 'finance-7-10'; });
        if (next) visible.push(next);
      }
    } else {
      var current = bands.find(function (x) { return age >= x.minAge && age <= x.maxAge && x.id !== 'finance-5-7'; });
      if (current) visible.push(current);
    }
    var intro = h('div', { class:'yz-say' }, [h('i',{text:'🤖'}), 'Я Пико. Проведу тебя через короткое объяснение, игру-вопрос и практическое задание. После урока задание появится в разделе «Дела → Учёба».']);
    var body = [intro, h('div',{class:'yz-note',text:'Важно: Сердца и Молнии — только игровые баллы приложения, не рубли и не настоящие деньги. В уроках используются вымышленные суммы. Пароли, PIN и коды подтверждения не вводи и никому не сообщай.'})];
    visible.forEach(function (band) {
      var done = bandDone(band, progress), wrap = h('div',{class:'panel stack g8'});
      wrap.appendChild(h('b',{text:band.title}));
      wrap.appendChild(h('p',{class:'hint',text:band.ageLabel+' · '+band.count+' занятий · '+band.duration}));
      wrap.appendChild(h('p',{text:band.outcome}));
      wrap.appendChild(h('div',{class:'pbar'},[h('i',{style:'width:'+Math.round(done/band.count*100)+'%'})]));
      wrap.appendChild(h('p',{class:'hint',text:done+' из '+band.count+' занятий пройдено'}));
      wrap.appendChild(h('button',{class:'btn-green wide',text:'Открыть программу',on:{click:function(){openFinanceBand(band);}}}));
      body.push(wrap);
    });
    if (age === 7 && visible.length === 1) {
      body.push(h('p',{class:'hint',text:'В 7 лет сначала проходится базовый маршрут 5–7 лет. После всех 16 занятий откроется следующая программа 7–10 лет.'}));
    }
    body.push(h('div',{class:'panel stack g8'},[
      h('b',{text:'Источники и дополнительные материалы'}),
      h('p',{class:'hint',text:'Курс Пико разработан как игровое дополнение к материалам Банка России и FinCult. Он не заменяет занятия педагога и разбор реальных договоров со взрослым.'}),
      h('button',{class:'btn-ghost wide',text:'Банк России: финансовая грамотность',on:{click:function(){openUrl('https://www.cbr.ru/');}}}),
      h('button',{class:'btn-ghost wide',text:'FinCult: материалы для обучения',on:{click:function(){openUrl('https://fincult.info/teaching/');}}})
    ]));
    screen('Финансовая грамотность', body, { back:openHub });
    speak('Я подготовил для тебя программу по возрасту. Сначала выберем маршрут, а потом пройдём игру, пример и практическое задание.');
  }
  function openFinanceBand(band) {
    var p = financeProgress(), root = screen(band.title, [
      h('div',{class:'yz-say'},[h('i',{text:'🤖'}),'Я буду вести уроки по порядку. Сначала послушай объяснение, затем реши игровой кейс и забери практическое задание.'])
    ],{back:openFinance});
    var body = root.querySelector('.yzo-b');
    body.appendChild(h('p',{class:'hint',text:band.ageLabel+' · '+band.count+' занятий · '+band.duration+' · '+band.format}));
    var done = bandDone(band,p);
    body.appendChild(h('div',{class:'pbar'},[h('i',{style:'width:'+Math.round(done/band.count*100)+'%'})]));
    body.appendChild(h('p',{class:'hint',text:'Результат обучения: '+band.outcome}));
    body.appendChild(h('div',{class:'panel stack g8'},[h('b',{text:'Разделы курса'}),h('p',{text:band.modules.join(' · ')})]));
    band.lessons.forEach(function(lesson){
      var isDone=p.completed[lesson.id]===true, isAssigned=p.assigned[lesson.id]===true;
      var btn=h('button',{class:'yz-tile',on:{click:function(){openFinanceLesson(lesson,band);}}},[
        h('b',{text:String(lesson.index)+'. '+lesson.title}),
        h('span',{text:lesson.topic+' · '+lesson.duration}),
        h('span',{text:isDone?(isAssigned?'Пройдено · задание выдано':'Пройдено'):lesson.gameLabel})
      ]);
      if(isDone) btn.appendChild(h('span',{class:'pill ok',text:'Пройдено'}));
      body.appendChild(btn);
    });
    body.appendChild(h('p',{class:'hint',text:band.familyPractice}));
  }
  function openFinanceLesson(lesson, band) {
    var progress=financeProgress(), tries=0, solved=false, stage=0;
    var root=null, body=null;
    function draw() {
      root=screen(lesson.title,[],{back:function(){openFinanceBand(band);}});
      body=root.querySelector('.yzo-b');
      body.appendChild(h('p',{class:'hint',text:band.ageLabel+' · занятие '+lesson.index+' из '+band.count+' · '+lesson.duration}));
      if(stage===0){
        body.appendChild(h('div',{class:'yz-say'},[h('i',{text:'🤖'}),'Привет! Сегодня я научу тебя одному полезному финансовому правилу. Сначала разберёмся, потом сыграем.']));
        body.appendChild(h('div',{class:'panel stack g8'},[h('b',{text:'Объяснение Пико'}),h('p',{text:lesson.intro})]));
        body.appendChild(h('div',{class:'panel stack g8'},[h('b',{text:'Разберём пример'}),h('p',{text:lesson.example})]));
        body.appendChild(h('div',{class:'yz-note'},[h('b',{text:lesson.gameLabel}),h('p',{text:'Внимательно посмотри на ситуацию и выбери решение. Ошибаться можно: я подскажу и объясню.'})]));
        body.appendChild(h('button',{class:'btn-green wide',text:'Начать игру',on:{click:function(){stage=1;draw();speak(lesson.question);}}}));
        speak(lesson.intro+' Пример. '+lesson.example);
      } else if(stage===1){
        body.appendChild(h('div',{class:'yz-say'},[h('i',{text:'🤖'}),'Теперь твой ход. Не торопись и подумай, какой ответ лучше всего объясняется нашим примером.']));
        body.appendChild(h('div',{class:'panel stack g8'},[h('b',{text:lesson.gameLabel}),h('p',{text:lesson.question})]));
        var feedback=h('div',{class:'yz-note',hidden:true});
        var choices=h('div',{class:'stack g8'});
        lesson.options.forEach(function(option,index){
          choices.appendChild(h('button',{class:'btn-ghost wide',text:option,on:{click:function(){
            if(solved)return;
            if(index===lesson.correct){
              solved=true; feedback.hidden=false;
              feedback.textContent='Верно! '+lesson.explanation;
              speak('Верно! '+lesson.explanation);
              choices.appendChild(h('button',{class:'btn-green wide',text:'Перейти к практическому заданию',on:{click:function(){stage=2;draw();speak('Теперь выполни практическое задание. Я добавлю его в твои задачи.');}}}));
            }else{
              tries++; feedback.hidden=false;
              feedback.textContent=tries<2?'Пока не так. Вернись к примеру и проверь, что важно в этой ситуации.':'Подсказка: '+lesson.explanation+' Попробуй выбрать ещё раз.';
              speak(tries<2?'Подумай ещё раз и проверь пример.':lesson.explanation);
            }
          }}}));
        });
        body.appendChild(choices); body.appendChild(feedback);
      } else {
        body.appendChild(h('div',{class:'yz-say'},[h('i',{text:'🤖'}),'Отлично! Теперь применим правило в жизни. Выполни небольшое задание дома или вместе со взрослым.']));
        body.appendChild(h('div',{class:'panel stack g8'},[h('b',{text:'Практика'}),h('p',{text:lesson.practice})]));
        body.appendChild(h('div',{class:'yz-note'},[h('b',{text:'Что будет дальше'}),h('p',{text:'Я добавлю это задание в раздел приложения «Дела → Учёба». Когда выполнишь его, нажми «Сделал!». Родитель сможет проверить задание и подтвердить игровые Сердца.'})]));
        var already=progress.assigned[lesson.id]===true;
        body.appendChild(h('button',{class:'btn-green wide',text:already?'Задание уже выдано — открыть программу':'Добавить задание в «Дела → Учёба»',on:{click:function(){
          if(already){openFinanceBand(band);return;}
          var ok=apply({type:'task-add',taskId:'finance-'+lesson.id,title:'Финансы: '+lesson.title,category:'study',hearts:2,description:'Пико: '+lesson.practice});
          if(!ok){toast('Не удалось добавить задание. Освободи место в памяти приложения и повтори.');return;}
          progress.completed[lesson.id]=true; progress.assigned[lesson.id]=true; saveFinanceProgress(progress);
          speak('Задание добавлено. Найди его в разделе Дела, категория Учёба. Когда выполнишь, нажми Сделал.');
          toast('Задание добавлено в «Дела → Учёба».');
          reloadSoon();
        }}}));
        body.appendChild(h('button',{class:'btn-ghost wide',text:'Вернуться к урокам',on:{click:function(){openFinanceBand(band);}}}));
        speak(lesson.practice);
      }
    }
    draw();
  }

  // ---------- математика ----------
  function openMath() {
    var s = st(); if (!s || !s.profile) return;
    var inp = h('input', { type: 'text', inputmode: 'text', class: 'yz-in wide', placeholder: s.profile.age <= 6 ? 'Например: 3 + 4' : 'Например: 34 + 58 или 56 : 7 = 8', maxlength: '24', 'aria-label': 'Пример из домашки' });
    screen('Математика с Пико', [
      h('div', { class: 'yz-say' }, [h('i', { text: '➗' }), 'Я не скажу готовый ответ, зато помогу решить самому, шаг за шагом.']),
      h('button', { class: 'yz-tile', on: { click: function () { train(s.profile.age, { n: 0, ok: 0, of: total(s.profile.age) }); } } }, [h('i', { text: '🏋️' }), h('b', { text: 'Тренировка: ' + total(s.profile.age) + ' ' + plural(total(s.profile.age), 'пример', 'примера', 'примеров') }), h('span', { text: 'Примеры под твой возраст (' + s.profile.age + ' ' + plural(s.profile.age, 'год', 'года', 'лет') + ')' })]),
      h('div', { class: 'panel stack g8' }, [h('b', { text: 'Пример из домашки' }), h('p', { class: 'hint', text: 'Напиши пример. Если уже решил — допиши свой ответ после «=», и я проверю.' }), inp,
        h('button', { class: 'btn-green wide', text: 'Решаем вместе', on: { click: function () {
          var p = T.parse(inp.value); if (!p) { toast('Напиши пример цифрами, например 34 + 58.'); return; }
          if (p.error) { toast(p.error); return; }
          if (p.given != null) { var c = T.check(p, p.given); if (c.ok) { screen('Проверка', [h('div', { class: 'yz-ok', text: T.show(p) + ' = ' + p.given + '. ' + c.msg }), h('button', { class: 'btn-green wide', text: 'Ещё пример', on: { click: function () { openMath(); } } })]); speak(c.msg); return; } toast(c.msg + ' Давай по шагам.'); }
          guided(p, 0, null);
        } } })])
    ]);
  }
  function total(age) { return age <= 6 ? 5 : 10; }
  function answerBox(onOk) {
    var inp = h('input', { type: 'text', inputmode: 'numeric', pattern: '[0-9]*', class: 'yz-in wide yz-ans', 'aria-label': 'Ответ', maxlength: '7' });
    var btn = h('button', { class: 'btn-green wide', text: 'Проверить', on: { click: function () { onOk(inp.value.replace(/\D/g, '')); } } });
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') btn.click(); });
    setTimeout(function () { inp.focus(); }, 50);
    return [inp, btn];
  }
  function train(age, sc, p, tries) {
    p = p || T.generate(age); tries = tries || 0;
    var msg = h('div', { class: 'yz-note', hidden: true });
    var box = answerBox(function (v) {
      if (v === '') { toast('Напиши ответ цифрами.'); return; }
      var c = T.check(p, +v);
      if (c.ok) { sc.n++; sc.ok += tries === 0 ? 1 : 0; speak(c.msg); if (sc.n >= sc.of) return done(sc); toast(c.msg); return train(age, sc); }
      tries++;
      var hs = T.hints(p);
      if (tries >= 3) { sc.n++; toast('Давай разберём этот пример по шагам.'); return guided(p, 0, function () { if (sc.n >= sc.of) done(sc); else train(age, sc); }); }
      msg.hidden = false; msg.textContent = c.msg + ' Подсказка: ' + (hs[tries - 1] || hs[hs.length - 1]); speak(c.msg + ' ' + (hs[tries - 1] || ''));
    });
    screen('Пример ' + (sc.n + 1) + ' из ' + sc.of, [h('div', { class: 'yz-row between' }, [h('span', { class: 'hint', text: 'С первого раза: ' + sc.ok }), h('button', { class: 'btn sm soft', text: 'Подсказка', on: { click: function () { var hs = T.hints(p); msg.hidden = false; msg.textContent = hs[Math.min(tries, hs.length - 1)]; } } })]),
      h('div', { class: 'yz-ex', text: T.show(p) + ' = ?' }), box[0], msg, box[1]], { back: openMath });
  }
  function done(sc) {
    var good = sc.ok >= Math.ceil(sc.of * 0.7);
    screen('Тренировка окончена', [h('div', { class: 'yz-ok', text: 'С первого раза ты решил ' + sc.ok + ' из ' + sc.of + '. ' + (good ? 'Отличный результат!' : 'Хорошая работа! Повтори ещё разок — станет легче.') }),
      good ? h('button', { class: 'btn-green wide', text: 'Показать родителю (+♥)', on: { click: function () { if (apply({ type: 'task-submit', taskId: 'study-math', note: sc.ok + ' из ' + sc.of, at: Date.now() })) reloadSoon(); } } }) : null,
      h('button', { class: 'btn-ghost wide', text: 'Потренироваться ещё', on: { click: function () { var s = st(); train(s.profile.age, { n: 0, ok: 0, of: total(s.profile.age) }); } } })].filter(Boolean));
    speak('Тренировка окончена! С первого раза ' + sc.ok + ' из ' + sc.of + '.');
  }
  function guided(p, i, after) {
    var list = T.steps(p), stp = list[i], tries = 0;
    var past = h('div', { class: 'yz-steps' }, list.slice(0, i).map(function (x, k) { return h('div', { text: '✓ Шаг ' + (k + 1) + ' выполнен' }); }));
    var msg = h('div', { class: 'yz-note', hidden: true });
    var box = answerBox(function (v) {
      if (v === '') { toast('Напиши ответ цифрами.'); return; }
      if (+v === stp.ans) {
        if (stp.after) toast(stp.after);
        if (i + 1 < list.length) return guided(p, i + 1, after);
        speak('Молодец! Ты решил пример сам!');
        return screen('Решено!', [h('div', { class: 'yz-ok', text: T.show(p) + ' = ' + p.ans + (p.rem ? ' (остаток ' + p.rem + ')' : '') + '. Ты решил это сам!' }),
          h('button', { class: 'btn-green wide', text: after ? 'Дальше' : 'Ещё пример', on: { click: after || openMath } })]);
      }
      tries++; msg.hidden = false; msg.textContent = (tries === 1 ? 'Не совсем. ' : 'Ещё попытка. ') + stp.hint; speak('Не совсем. ' + stp.hint);
    });
    screen(T.show(p), [h('div', { class: 'yz-ex', text: T.show(p) }), past, h('div', { class: 'yz-say' }, [h('i', { text: '🤖' }), stp.ask]), box[0], msg, box[1]], { back: after ? function () { after(); } : openMath });
    speak(stp.ask.replace(/−/g, 'минус').replace(/×/g, 'умножить на').replace(/:/g, ' разделить на '));
  }

  // ---------- кнопки в экранах приложения ----------
  function inject() {
    var main = document.getElementById('main'); if (!main) return;
    var top = main.querySelector('.topbar b');
    if (top && /Родительский режим/.test(top.textContent) && !main.querySelector('.yz-parent')) {
      var seg = main.querySelector('.seg'), tb = main.querySelector('.topbar'), at = seg || tb;
      if (at) at.parentNode.insertBefore(h('button', { class: 'panel yz-parent yz-pcard', on: { click: function () { parentUntil = Date.now() + 15 * 60 * 1000; openParent(); } } }, [h('i', { text: '🎁' }), h('div', { class: 'grow' }, [h('b', { text: 'Магазин целей: цены в рублях и курс' }), h('div', { class: 'small muted', text: 'Каталог подарков, курс ♥ → ₽, бюджет, голос Пико, документы' })])]), at.nextSibling);
    }
    var ht = main.querySelector('.hdr-t');
    if (ht && ht.textContent === 'Награды' && !main.querySelector('.yz-shop')) {
      var page = main.querySelector('.page');
      if (page) page.insertBefore(h('button', { class: 'card yz-shop yz-pcard', on: { click: function () { openShop(); } } }, [h('i', { text: '🎁' }), h('div', { class: 'grow' }, [h('b', { text: 'Магазин целей' }), h('div', { class: 'hint', text: 'Выбери настоящий подарок и копи на него Сердца' })])]), page.firstChild);
    }
  }
  var main0 = document.getElementById('main');
  if (main0 && window.MutationObserver) new MutationObserver(inject).observe(main0, { childList: true, subtree: true });
  inject();
  // уведомление после перезапуска (что применилось)
  try { var notes = JSON.parse(LS.getItem(E.NOTE_KEY) || 'null'); if (notes && notes.length) { LS.removeItem(E.NOTE_KEY); setTimeout(function () { toast(notes.join(' ')); }, 700); } } catch (e) { /* ignore */ }
  window.PicoUI = { openHub: openHub, openShop: openShop, openDraw: openDraw, openColoringGallery: openColoringGallery, openArtSchool: openArtSchool, openFinance: openFinance, openMath: openMath, openDoc: openDoc, close: close };
})();
