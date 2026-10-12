import { registerPlugin } from '@capacitor/core';

(function () {
  'use strict';

  // The trained weights are hosted separately, never embedded in the APK.
  var MANIFEST_URL = 'https://huggingface.co/paulafanasyev/ya-zaryadka-pico-offline/resolve/main/model-manifest.json?download=true';
  var EXPECTED_SOURCE_ADAPTER_ARCHIVE_SHA256 = '3d8234ce70dcf47aa76d6d1c7b052fde714f5c7cfadf91cb34123df3639ea583';
  var STORAGE_KEY = 'yz_pico_offline_model_v1';
  var configuredPath = '';
  var activeChatId = '';
  var installing = false;
  var sending = false;
  var modulesPromise = null;

  async function getModules() {
    if (!modulesPromise) {
      // Register only the native bridge. This keeps the browser bundle independent of MediaPipe
      // web assets; the LLM itself is intentionally Android-only in this app.
      modulesPromise = Promise.resolve({
        llm: registerPlugin('PicoLocalLLM'),
        integrity: registerPlugin('PicoModelIntegrity')
      });
    }
    return modulesPromise;
  }

  function isAndroidNative() {
    try {
      return !!(window.Capacitor && typeof window.Capacitor.getPlatform === 'function' && window.Capacitor.getPlatform() === 'android');
    } catch (e) { return false; }
  }

  function readState() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null'); }
    catch (e) { return null; }
  }

  function status() {
    var state = readState();
    return {
      installed: !!(state && state.path && state.sha256 && state.verifiedSha256 === state.sha256 && state.version),
      version: state && state.version || null,
      sha256: state && state.sha256 || null,
      fileName: state && state.fileName || null,
      sizeBytes: state && state.sizeBytes || 0,
      path: state && state.path || null
    };
  }

  async function getManifest() {
    if (!isAndroidNative()) return { status: 'unsupported' };
    try {
      var response = await fetch(MANIFEST_URL, { cache: 'no-store' });
      if (!response.ok) return { status: 'pending', httpStatus: response.status };
      var manifest = await response.json();
      if (manifest.status !== 'ready') return { status: 'pending' };

      var sourceHash = String(manifest.sourceAdapterArchiveSha256 || '').toLowerCase();
      var hash = String(manifest.sha256 || '').toLowerCase();
      var fileName = String(manifest.fileName || '');
      var modelUrl = new URL(String(manifest.modelUrl || ''));
      var sizeBytes = Number(manifest.sizeBytes || 0);
      var allowedPrefix = '/paulafanasyev/ya-zaryadka-pico-offline/resolve/';

      if (sourceHash !== EXPECTED_SOURCE_ADAPTER_ARCHIVE_SHA256) return { status: 'pending', reason: 'adapter provenance mismatch' };
      var qualityStatus = String(manifest.modelQualityStatus || 'NOT_PROVEN');
      if (qualityStatus !== 'PASS') return { status: 'pending', reason: 'quality gate not passed', modelQualityStatus: qualityStatus };
      if (!/^[a-zA-Z0-9._-]+\.litertlm$/.test(fileName)) throw new Error('Некорректное имя файла модели.');
      if (!/^[0-9a-f]{64}$/.test(hash)) throw new Error('В манифесте отсутствует корректный SHA-256 модели.');
      if (modelUrl.protocol !== 'https:' || modelUrl.hostname !== 'huggingface.co' ||
          modelUrl.pathname.indexOf(allowedPrefix) !== 0 || !modelUrl.pathname.endsWith('/' + fileName)) {
        throw new Error('Недопустимый адрес модели.');
      }
      if (!manifest.version || !Number.isFinite(sizeBytes) || sizeBytes < 100000000 || sizeBytes > 8000000000) {
        throw new Error('Некорректный размер или версия модели.');
      }
      if (!/\/resolve\/[0-9a-f]{40}\//i.test(modelUrl.pathname)) throw new Error('URL модели должен использовать неизменяемый 40-символьный commit SHA.');

      return {
        status: 'ready',
        version: String(manifest.version),
        fileName: fileName,
        modelUrl: modelUrl.href,
        sha256: hash,
        sizeBytes: sizeBytes,
        sourceAdapterArchiveSha256: sourceHash,
        modelQualityStatus: qualityStatus
      };
    } catch (error) {
      return { status: 'invalid', error: String((error && error.message) || error) };
    }
  }

  async function ensureConfigured(state, alreadyVerified) {
    state = state || readState();
    if (!state || !state.path || !state.sha256 || state.verifiedSha256 !== state.sha256) {
      throw new Error('Офлайн-модель ещё не установлена или не прошла проверку целостности.');
    }
    if (configuredPath === state.path) return;

    try {
      var modules = await getModules();
      if (!alreadyVerified) {
        var fileCheck = await modules.integrity.verifyFile({ path: state.path, expectedSha256: state.sha256, expectedSizeBytes: state.sizeBytes });
        if (!fileCheck || !fileCheck.matches || fileCheck.sha256 !== state.verifiedSha256) throw new Error('Офлайн-модель не прошла повторную проверку целостности.');
      }
      await modules.llm.setModel({
        path: state.path,
        modelType: 'litertlm',
        maxTokens: 192,
        topk: 40,
        temperature: 0.35
      });
      var readiness = await modules.llm.getReadiness();
      if (readiness && readiness.readiness && readiness.readiness !== 'ready') {
        throw new Error('Движок модели не готов: ' + readiness.readiness);
      }
      configuredPath = state.path;
      activeChatId = '';
    } catch (error) {
      configuredPath = '';
      activeChatId = '';
      throw error;
    }
  }

  async function install(onProgress) {
    if (!isAndroidNative()) throw new Error('Установка пользовательской офлайн-модели поддерживается в Android-версии приложения.');
    if (installing) throw new Error('Установка модели уже выполняется.');
    installing = true;
    var progressListener = null;

    try {
      var manifest = await getManifest();
      if (manifest.status !== 'ready') {
        throw new Error('Пакет обученной модели ещё не опубликован или манифест не прошёл проверку.');
      }

      var previous = readState();
      if (previous && previous.version === manifest.version && previous.sha256 === manifest.sha256 &&
          previous.verifiedSha256 === manifest.sha256 && previous.path) {
        await ensureConfigured(previous);
        return status();
      }

      var modules = await getModules();
      progressListener = await modules.llm.addListener('downloadProgress', function (event) {
        if (typeof onProgress === 'function') onProgress({
          progress: Number(event.progress || 0),
          downloadedBytes: Number(event.downloadedBytes || 0),
          totalBytes: manifest.sizeBytes
        });
      });

      var downloaded = await modules.llm.downloadModel({
        url: manifest.modelUrl,
        filename: manifest.fileName
      });

      var verified = await modules.integrity.verifyFile({
        path: downloaded.path,
        expectedSha256: manifest.sha256,
        expectedSizeBytes: manifest.sizeBytes
      });

      if (!verified || !verified.matches) {
        throw new Error('Проверка SHA-256 или размера модели не пройдена. Повреждённый файл удалён.');
      }

      var state = {
        version: manifest.version,
        fileName: manifest.fileName,
        path: downloaded.path,
        sha256: manifest.sha256,
        verifiedSha256: verified.sha256,
        sizeBytes: verified.sizeBytes,
        sourceAdapterArchiveSha256: manifest.sourceAdapterArchiveSha256,
        modelQualityStatus: manifest.modelQualityStatus
      };

      configuredPath = '';
      await ensureConfigured(state, true);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));

      if (previous && previous.path && previous.path !== state.path) {
        try { await modules.integrity.deleteFile({ path: previous.path }); } catch (e) { /* old version cleanup is optional */ }
      }
      return status();
    } catch (error) {
      throw error;
    } finally {
      if (progressListener && progressListener.remove) {
        try { await progressListener.remove(); } catch (e) { /* ignore cleanup failures */ }
      }
      installing = false;
    }
  }

  async function answer(options) {
    if (!isAndroidNative()) throw new Error('Локальная Gemma 4 доступна только в Android-версии приложения.');
    if (sending) throw new Error('Предыдущий локальный ответ ещё генерируется.');
    sending = true;

    var textListener = null;
    var finishedListener = null;
    var errorListener = null;
    var timeout = null;

    try {
      var modules = await getModules();
      await ensureConfigured(readState());
      if (!activeChatId) {
        var chat = await modules.llm.createChat();
        activeChatId = chat.id;
      }

      var chunks = '';
      var generation;
      var resolveGeneration;
      var rejectGeneration;
      generation = new Promise(function (resolve, reject) {
        resolveGeneration = resolve;
        rejectGeneration = reject;
      });
      var chatId = activeChatId;

      textListener = await modules.llm.addListener('textFromAi', function (event) {
        if (event.chatId !== chatId || !event.text) return;
        chunks += event.text;
        if (options && typeof options.onChunk === 'function') options.onChunk(chunks);
      });
      finishedListener = await modules.llm.addListener('aiFinished', function (event) {
        if (event.chatId === chatId) resolveGeneration(chunks.trim());
      });
      errorListener = await modules.llm.addListener('generationError', function (event) {
        if (!event.chatId || event.chatId === chatId) rejectGeneration(new Error(event.error || 'Ошибка генерации.'));
      });
      timeout = setTimeout(function () {
        rejectGeneration(new Error('Локальная модель не ответила за 3 минуты.'));
      }, 180000);

      var systemPrompt = String((options && options.systemPrompt) || '');
      var userText = String((options && options.text) || '').trim();
      if (!userText) throw new Error('Пустое сообщение.');

      await modules.llm.sendMessage({
        chatId: chatId,
        message: systemPrompt + '\n\nСообщение ребёнка:\n' + userText
      });
      return await generation;
    } finally {
      if (timeout) clearTimeout(timeout);
      if (textListener && textListener.remove) {
        try { await textListener.remove(); } catch (e) { /* cleanup */ }
      }
      if (finishedListener && finishedListener.remove) {
        try { await finishedListener.remove(); } catch (e) { /* cleanup */ }
      }
      if (errorListener && errorListener.remove) {
        try { await errorListener.remove(); } catch (e) { /* cleanup */ }
      }
      sending = false;
    }
  }

  window.PicoOfflineAI = {
    isAndroidNative: isAndroidNative,
    status: status,
    getManifest: getManifest,
    install: install,
    answer: answer
  };
})();
