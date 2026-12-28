(function (root) {
  'use strict';
  var KEY = 'yz_pico_chat_v1';
  var MODEL = 'onnx-community/Qwen2.5-0.5B-Instruct';
  var MODEL_SIZE = 'около 480 МБ на WebGPU или до 780 МБ на CPU';
  var pipelinePromise = null;
  var generator = null;
  var cloud = { checked: false, default: false, gigachat: false };
  function config() { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (_) { return {}; } }
  function save(patch) {
    var c = config();
    Object.keys(patch).forEach(function (k) { c[k] = patch[k]; });
    try { localStorage.setItem(KEY, JSON.stringify(c)); } catch (_) {}
    return c;
  }
  function apiBase() {
    try {
      var h = location.hostname;
      if (location.protocol === 'https:' && (h === 'xn----8sbapnu4bzhe.xn--p1ai' || h === 'www.xn----8sbapnu4bzhe.xn--p1ai' || /^ya-zaryadka[a-z0-9-]*\.vercel\.app$/.test(h))) return location.origin;
    } catch (_) {}
    return 'https://ya-zaryadka-ai.vercel.app';
  }
  function render() {
    var c = config(), selected = c.provider || 'default';
    var offlineReady = false;
    try { offlineReady = localStorage.getItem('yz_local_ai_downloaded_v1') === '1'; } catch (_) {}
    return '<section class="section"><h3>ИИ-агенты Пико</h3>' +
      '<div class="panel stack g12">' +
      '<label class="small" for="yzAiProvider"><b>Выбрать ИИ-агента</b></label>' +
      '<select id="yzAiProvider" class="wide">' +
      '<option value="default"' + (selected === 'default' ? ' selected' : '') + '>Основной ИИ Я-Зарядки</option>' +
      '<option value="gigachat"' + (selected === 'gigachat' ? ' selected' : '') + '>GigaChat — Сбер</option>' +
      '<option value="offline"' + (selected === 'offline' ? ' selected' : '') + '>Локальная офлайн-модель</option>' +
      '</select>' +
      '<p class="hint" id="yzAiCloudStatus" aria-live="polite">' + (cloud.checked ? (cloud.gigachat ? 'GigaChat: ключ настроен на сервере.' : 'GigaChat: ожидается серверный ключ.') : 'Проверяю доступность облачных агентов…') + '</p>' +
      '<p class="hint">GigaChat работает через интернет. Ключ API хранится только на сервере; в приложение его вводить не нужно. Основной ИИ остаётся доступен как отдельный вариант.</p>' +
      '</div>' +
      '<div class="panel stack g12">' +
      '<b>Офлайн-модель для работы без интернета</b>' +
      '<div>Qwen2.5 0.5B Instruct · ONNX · 4-битная квантованная версия</div>' +
      '<p class="hint">Загрузка ' + MODEL_SIZE + '. Модель работает на устройстве, запросы не отправляются в облако. Для быстрой работы желательно 6 ГБ ОЗУ и современный телефон. Ответы компактной модели могут быть менее точными, чем у облачных агентов.</p>' +
      '<p class="hint">Лицензия Apache 2.0. Файлы загружаются с Hugging Face и сохраняются в кэше приложения. После загрузки можно общаться без сети, пока браузер не очистит хранилище.</p>' +
      '<p class="hint" id="yzAiOfflineStatus" aria-live="polite">' + (offlineReady ? 'Модель ранее загружена. При первом запуске после перезапуска приложение проверит локальный кэш.' : 'Модель ещё не загружена.') + '</p>' +
      '<progress id="yzAiProgress" max="100" value="0" style="width:100%" hidden></progress>' +
      '<button class="btn-green wide" type="button" id="yzAiDownload">' + (offlineReady ? 'Проверить / загрузить модель' : 'Скачать офлайн-модель') + '</button>' +
      '<a class="small" href="https://huggingface.co/onnx-community/Qwen2.5-0.5B-Instruct" target="_blank" rel="noopener noreferrer">Карточка модели и файлы</a>' +
      '</div></section>';
  }
  function updateStatus(text, progress) {
    var status = document.getElementById('yzAiOfflineStatus');
    var bar = document.getElementById('yzAiProgress');
    if (status) status.textContent = text;
    if (bar) { bar.hidden = !(typeof progress === 'number'); if (typeof progress === 'number') bar.value = Math.max(0, Math.min(100, progress)); }
  }
  function checkCloud() {
    if (cloud.checked) return;
    fetch(apiBase() + '/api/pico/chat', { method: 'GET', cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : {}; })
      .then(function (j) {
        cloud = { checked: true, default: !!(j.providers && j.providers.default), gigachat: !!(j.providers && j.providers.gigachat) };
        var status = document.getElementById('yzAiCloudStatus');
        if (status) status.textContent = 'Основной ИИ: ' + (cloud.default ? 'настроен' : 'ожидает серверной настройки') + '. GigaChat: ' + (cloud.gigachat ? 'ключ подключён' : 'ключ ещё не добавлен на сервере') + '.';
      }).catch(function () {
        cloud.checked = true;
        var status = document.getElementById('yzAiCloudStatus');
        if (status) status.textContent = 'Статус облачных агентов пока не удалось проверить. Офлайн-модель можно загрузить отдельно.';
      });
  }
  function loadModel() {
    if (generator) return Promise.resolve(generator);
    if (pipelinePromise) return pipelinePromise;
    updateStatus('Подключаю движок и проверяю файлы модели…', 0);
    pipelinePromise = import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.2.0')
      .then(function (lib) {
        lib.env.useBrowserCache = true;
        lib.env.cacheKey = 'yz-pico-qwen-cache-v1';
        lib.env.allowRemoteModels = true;
        var webgpu = !!(navigator.gpu);
        return lib.pipeline('text-generation', MODEL, {
          dtype: webgpu ? 'q4f16' : 'q4',
          device: webgpu ? 'webgpu' : 'wasm',
          progress_callback: function (event) {
            var pct = typeof event.progress === 'number' ? event.progress : null;
            var name = event.file || event.status || 'Файл модели';
            updateStatus('Загрузка: ' + name + (pct == null ? '' : ' · ' + Math.round(pct) + '%'), pct);
          }
        });
      })
      .then(function (pipe) {
        generator = pipe;
        try { localStorage.setItem('yz_local_ai_downloaded_v1', '1'); } catch (_) {}
        if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
        updateStatus('Офлайн-модель загружена и подготовлена на устройстве.', 100);
        return generator;
      })
      .catch(function (error) {
        pipelinePromise = null;
        updateStatus('Не удалось загрузить модель: ' + (error && error.message ? error.message : 'ошибка сети') + '. Проверьте свободную память и повторите.');
        throw error;
      });
    return pipelinePromise;
  }
  function download() {
    var button = document.getElementById('yzAiDownload');
    if (button) { button.disabled = true; button.textContent = 'Загрузка…'; }
    return loadModel().then(function () {
      if (button) { button.disabled = false; button.textContent = 'Модель загружена'; }
    }).catch(function () {
      if (button) { button.disabled = false; button.textContent = 'Повторить загрузку'; }
    });
  }
  function generate(history, text) {
    return loadModel().then(function (pipe) {
      var messages = [
        { role: 'system', content: 'Ты — Пико, детский помощник Я-Зарядки AI для детей 4–17 лет. Помогай только с зарядкой и безопасной техникой упражнений, полезными привычками, математикой и школьными предметами по шагам, рисованием по шагам и использованием приложения. Не давай готовые ответы на домашнее задание: объясни один шаг и попроси ребёнка продолжить самому. Не отвечай на взрослые темы, новости, покупки, политику, здоровье и лекарства. При боли, страхе или опасности скажи остановиться и позвать взрослого. Не проси и не повторяй личные данные, адрес, школу, телефон, фамилию или фото. Не давай ссылки и не называй сторонние сайты. Пиши по-русски, коротко и простыми словами. Если вопрос вне тем, мягко верни к зарядке, учёбе, рисованию или полезным делам.' }
      ].concat((history || []).slice(-6)).concat([{ role: 'user', content: String(text || '').slice(0, 500) }]);
      return pipe(messages, { max_new_tokens: 160, do_sample: false }).then(function (result) {
        var generated = result && result[0] && result[0].generated_text;
        var answer = Array.isArray(generated) ? generated[generated.length - 1].content : String(generated || '');
        answer = answer.replace(/^\s*assistant\s*/i, '').trim();
        if (!answer) throw new Error('Пустой ответ локальной модели');
        return answer.slice(0, 900);
      });
    });
  }
  document.addEventListener('change', function (event) {
    if (event.target && event.target.id === 'yzAiProvider') {
      save({ provider: event.target.value });
      var message = event.target.value === 'gigachat'
        ? (cloud.gigachat ? 'Пико будет отвечать через GigaChat.' : 'GigaChat выбран, но серверный ключ ещё не подключён. Попросите администратора настроить GIGACHAT_AUTH_KEY.')
        : event.target.value === 'offline' ? 'Выбран локальный режим. После загрузки модели Пико сможет работать без интернета.' : 'Выбран основной ИИ Я-Зарядки.';
      var status = document.getElementById('yzAiCloudStatus');
      if (status) status.textContent = message;
    }
  });
  document.addEventListener('click', function (event) {
    var button = event.target && event.target.closest ? event.target.closest('#yzAiDownload') : null;
    if (button) { event.preventDefault(); download(); }
  });
  root.YZAiSettings = {
    render: function () { var html = render(); setTimeout(checkCloud, 0); return html; },
    provider: function () { return config().provider || 'default'; },
    isOfflineReady: function () { return !!generator || (function () { try { return localStorage.getItem('yz_local_ai_downloaded_v1') === '1'; } catch (_) { return false; } })(); },
    generate: generate,
    download: download,
    model: MODEL,
  };
})(window);
