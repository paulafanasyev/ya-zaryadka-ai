(function (root) {
  'use strict';
  var API = root.YZ_API_BASE ? root.YZ_API_BASE.replace(/\/$/,'') + '/api' : '';
  var TOKEN_KEY = 'yz_parent_access_v1';
  var CACHE_KEY = 'yz_parent_account_cache_v1';
  var message = '';
  function token() { try { return localStorage.getItem(TOKEN_KEY) || ''; } catch (_) { return ''; } }
  function cache() { try { return JSON.parse(localStorage.getItem(CACHE_KEY) || '{}'); } catch (_) { return {}; } }
  function save(data) { try { localStorage.setItem(CACHE_KEY, JSON.stringify(data)); } catch (_) {} }
  function esc(value) { return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) { return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]); }); }
  async function request(path, options) {
    if (!API) throw new Error('Адрес облачного API не настроен. Регистрация станет доступна после подключения сервера.');
    options = options || {};
    var headers = Object.assign({ 'Content-Type': 'application/json' }, options.headers || {});
    if (token()) headers.Authorization = 'Bearer ' + token();
    var response = await fetch(API + path, Object.assign({}, options, { headers: headers }));
    var data = await response.json().catch(function () { return {}; });
    if (!response.ok) throw new Error(data.message || data.error || 'Ошибка облачного кабинета');
    return data;
  }
  async function refresh() {
    var data = await request('/auth/me', { method: 'GET' });
    save({ parent: data.parent, children: data.children || [] });
    return data;
  }
  function render(profile) {
    var t = token(), data = cache(), children = Array.isArray(data.children) ? data.children : [];
    if (!t) return '<section class="section"><h3>Аккаунт родителя</h3><p class="small muted">Создайте аккаунт или войдите. Один и тот же email и пароль используются на сайте и в приложении.</p><label class="small" for="cloudAccountEmail">Email</label><input id="cloudAccountEmail" type="email" autocomplete="username" placeholder="name@example.ru"><label class="small" for="cloudAccountPassword">Пароль · от 10 символов</label><input id="cloudAccountPassword" type="password" minlength="10" autocomplete="new-password" placeholder="Не менее 10 символов"><label class="check small"><input id="cloudTermsConsent" type="checkbox"> Принимаю <a href="../terms.html" target="_blank" rel="noopener">условия использования</a> и <a href="../privacy.html" target="_blank" rel="noopener">политику конфиденциальности</a>.</label><div class="row"><button class="btn sm" data-act="cloud-account-register">Регистрация</button><button class="btn sm soft" data-act="cloud-account-login">Войти</button></div><p id="cloudAccountStatus" class="small muted" role="status">' + esc(message) + '</p></section>';
    var options = children.map(function (child) { return '<option value="' + esc(child.id) + '"' + (data.selectedChild === child.id ? ' selected' : '') + '>' + esc(child.display_name) + ' · ' + esc(child.age) + ' лет</option>'; }).join('');
    var p = profile || {};
    return '<section class="section"><h3>Аккаунт родителя</h3><div class="row"><b>' + esc((data.parent || {}).email || 'Вход выполнен') + '</b><button class="btn sm soft" data-act="cloud-account-logout">Выйти</button></div><button class="btn sm soft" data-act="cloud-account-refresh">Обновить профили</button>' +
      (children.length ? '<label class="small" for="cloudAccountChild">Профиль для привязки</label><select id="cloudAccountChild">' + options + '</select><button class="btn sm" data-act="cloud-account-pair">Привязать это устройство</button>' : '<p class="small muted">В аккаунте пока нет профиля ребёнка. Создайте его ниже.</p>') +
      '<details><summary>Добавить профиль ребёнка</summary><label class="small" for="cloudChildName">Имя</label><input id="cloudChildName" maxlength="40" value="' + esc(p.name || '') + '"><label class="small" for="cloudChildAge">Возраст</label><select id="cloudChildAge">' + Array.from({length:14}, function (_,i) { var age=i+4; return '<option value="' + age + '"' + (Number(p.age)===age?' selected':'') + '>' + age + '</option>'; }).join('') + '</select><label class="check small"><input id="cloudChildConsent" type="checkbox"> Я родитель или законный представитель и разрешаю создание облачного профиля и передачу статистики занятий. Камера, фото и видео не отправляются.</label><button class="btn sm" data-act="cloud-account-create-child">Создать профиль</button></details>' +
      '<p id="cloudAccountStatus" class="small muted" role="status">' + esc(message) + '</p></section>';
  }
  async function handle(action, profile) {
    var email = (document.getElementById('cloudAccountEmail') || {}).value || '';
    var password = (document.getElementById('cloudAccountPassword') || {}).value || '';
    try {
      if (action === 'register' || action === 'login') {
        var credentials = { email: email, password: password };
        if (action === 'register') {
          if (!((document.getElementById('cloudTermsConsent') || {}).checked)) throw new Error('Подтвердите согласие с условиями и политикой конфиденциальности.');
          credentials.termsAccepted = true; credentials.termsVersion = '2026-10-14-v1';
        }
        var result = await request('/auth/' + action, { method: 'POST', body: JSON.stringify(credentials) });
        localStorage.setItem(TOKEN_KEY, result.token);
        await refresh();
        message = action === 'register' ? 'Аккаунт создан. Теперь добавьте профиль ребёнка.' : 'Вход выполнен. Профили загружены.';
      } else if (action === 'refresh') {
        await refresh(); message = 'Список профилей обновлён.';
      } else if (action === 'create-child') {
        var name = ((document.getElementById('cloudChildName') || {}).value || (profile && profile.name) || '').trim();
        var age = Number((document.getElementById('cloudChildAge') || {}).value || (profile && profile.age));
        var consent = !!((document.getElementById('cloudChildConsent') || {}).checked);
        if (!consent) throw new Error('Подтвердите согласие родителя перед созданием профиля.');
        var created = await request('/parent/children', { method: 'POST', body: JSON.stringify({ name: name, age: age, consent: true, consentVersion: '2026-10-14-v1' }) });
        await refresh();
        save(Object.assign({}, cache(), { selectedChild: created.child.id }));
        message = 'Профиль ребёнка создан. Выберите его и привяжите устройство.';
      } else if (action === 'pair') {
        var selected = (document.getElementById('cloudAccountChild') || {}).value || cache().selectedChild || '';
        if (!selected) throw new Error('Сначала создайте или выберите профиль ребёнка.');
        var code = await request('/parent/pair-code', { method: 'POST', body: JSON.stringify({ childId: selected }) });
        if (!root.YZCloudSync) throw new Error('Модуль синхронизации не загружен.');
        await root.YZCloudSync.pair(code.code);
        message = 'Устройство привязано. История занятий будет синхронизироваться при подключении к интернету.';
      } else if (action === 'logout') {
        try { await request('/auth/logout', { method: 'POST', body: '{}' }); } catch (_) {}
        localStorage.removeItem(TOKEN_KEY); localStorage.removeItem(CACHE_KEY); message = 'Вы вышли из аккаунта.';
      }
    } catch (error) { message = error.message || 'Не удалось выполнить действие.'; }
    return message;
  }
  root.YZParentAccount = { render: render, handle: handle, refresh: refresh };
})(window);
