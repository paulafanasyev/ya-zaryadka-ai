/* Gurnov 2D SVG stage adapter for the Ya-Zaryadka Champion session. */
(() => {
  'use strict';
  const STAGE_ID = 'championCoachAvatar';
  const SCRIPT_URL = new URL('gurnov-puppet.svg.gz.b64', import.meta.url);
  const HEAD_URL = new URL('gurnov-puppet-head.svg', import.meta.url);
  const mounted = new WeakMap();
  const active = new Map();
  const STYLE = `
    .champion-avatar-stage.gurny-2d-stage{background:linear-gradient(160deg,#f5f7f3,#e8ece6);border-color:rgba(255,255,255,.7)}
    .gurny-2d-stage #championCoachAvatar{position:absolute;inset:0;width:100%;height:100%;display:block;overflow:hidden;pointer-events:none}
    .gurny-2d-stage [data-gurny-svg]{position:absolute;inset:0;width:100%;height:100%;display:grid;place-items:center;overflow:hidden}
    .gurny-2d-stage svg.gurny-2d-character{display:block;width:100%;height:100%;max-width:100%;max-height:100%;overflow:visible}
    .gurny-2d-stage [data-gurny-error]{position:absolute;inset:0;display:grid;place-items:center;padding:12px;color:#7d211c;text-align:center;font-size:12px;line-height:1.35}
    .gurny-2d-stage .champion-avatar-status{display:block}
    #championCoachAvatar[data-avatar-ready="true"]~.champion-avatar-status{display:none}
    .champion-avatar-stage.gurny-2d-stage .champion-avatar-view-toggle{display:none!important}
  `;
  function ensureStyle() {
    if (document.getElementById('gurny-2d-stage-style')) return;
    const style = document.createElement('style');
    style.id = 'gurny-2d-stage-style';
    style.textContent = STYLE;
    document.head.appendChild(style);
  }
  function setStatus(id, message) {
    const status = id ? document.getElementById(id) : null;
    if (status) status.textContent = message;
  }
  function choreography(kind) {
    switch (String(kind || '').toLowerCase()) {
      case 'neck':
        return [
          {pose:'bend_left',duration:650,hold:220},
          {pose:'neutral',duration:360,hold:120},
          {pose:'bend_right',duration:650,hold:220},
          {pose:'neutral',duration:360,hold:120}
        ];
      case 'twist':
        return [
          {pose:{torso:-7,arm_left_upper:54,arm_right_upper:-54},duration:600,hold:160},
          {pose:{torso:7,arm_left_upper:54,arm_right_upper:-54},duration:600,hold:160},
          {pose:'arms_out',duration:360,hold:120},
          {pose:'neutral',duration:420,hold:180}
        ];
      case 'arms':
      case 'armraise':
      case 'arm_raise':
      case 'warmup':
        return [
          {pose:'neutral',duration:420,hold:100},
          {pose:'arms_out',duration:700,hold:180},
          {pose:'arms_up',duration:820,hold:220},
          {pose:'arms_out',duration:700,hold:180},
          {pose:'neutral',duration:620,hold:360}
        ];
      case 'trunkside':
      case 'trunk':
        return [
          {pose:'bend_left',duration:720,hold:180},
          {pose:'neutral',duration:380,hold:100},
          {pose:'bend_right',duration:720,hold:180},
          {pose:'neutral',duration:380,hold:100}
        ];
      case 'trunkforwardback':
      case 'toes':
        return [
          {pose:{torso:-15,neck:4,head:7},duration:720,hold:220},
          {pose:'neutral',duration:520,hold:160},
          {pose:{torso:-10,neck:2,head:4},duration:620,hold:160},
          {pose:'neutral',duration:520,hold:160}
        ];
      case 'squat':
        return [
          {pose:'squat',duration:650,hold:220},
          {pose:'neutral',duration:600,hold:220}
        ];
      case 'march':
        return [
          {pose:'march_left',duration:360,hold:100},
          {pose:'neutral',duration:260,hold:70},
          {pose:'march_right',duration:360,hold:100},
          {pose:'neutral',duration:260,hold:160}
        ];
      case 'idle':
      default:
        return [
          {pose:'presenter',duration:900,hold:1400},
          {pose:{torso:1.2,neck:-0.4,head:-0.8,arm_left_upper:8.5,arm_left_forearm:-10.5,hand_left:-4,arm_right_upper:-4.5},duration:1400,hold:900},
          {pose:{torso:-1.2,neck:0.4,head:0.8,arm_left_upper:7.5,arm_left_forearm:-9.5,hand_left:-3.5,arm_right_upper:-3.5},duration:1400,hold:900},
          {pose:'presenter',duration:900,hold:1400}
        ];
    }
  }
  function createApi(stage, statusId) {
    let activePose = stage.dataset.avatarPose || 'idle';
    let paused = false, visible = true, loaded = false, destroyed = false;
    function stop() {
      if (window.Gurnov2D) window.Gurnov2D.stopSequence();
    }
    function play() {
      if (!loaded || destroyed || paused || !visible || !window.Gurnov2D) return;
      stop();
      window.Gurnov2D.playSequence(choreography(activePose), true).catch(error => {
        setStatus(statusId, 'Ошибка анимации: ' + (error.message || error));
      });
    }
    const api = {
      setPose(kind) {
        activePose = String(kind || 'idle');
        if (loaded) play();
      },
      setPaused(value) {
        paused = !!value;
        if (paused) stop(); else play();
      },
      setVisible(value) {
        visible = !!value;
        if (visible) play(); else stop();
      },
      dispose() {
        destroyed = true;
        stop();
        active.delete(stage);
        mounted.delete(stage);
      },
      getState() { return {loaded,activePose,paused,visible}; }
    };
    Promise.all([
      fetch(SCRIPT_URL, {credentials:'same-origin',cache:'force-cache'})
        .then(response => {
          if (!response.ok) throw new Error('HTTP ' + response.status + ' при загрузке 2D-куклы');
          return response.text();
        })
        .then(encoded => {
          if (typeof DecompressionStream !== 'function') {
            throw new Error('Браузер не поддерживает распаковку SVG-ресурса');
          }
          const binary = atob(encoded.trim());
          const bytes = Uint8Array.from(binary, character => character.charCodeAt(0));
          const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
          return new Response(stream).text();
        }),
      fetch(HEAD_URL, {credentials:'same-origin',cache:'force-cache'})
        .then(response => {
          if (!response.ok) throw new Error('HTTP ' + response.status + ' при загрузке векторной головы');
          return response.text();
        })
    ])
      .then(([source, headSource]) => {
        const parsed = new DOMParser().parseFromString(source, 'image/svg+xml');
        const headParsed = new DOMParser().parseFromString(headSource, 'image/svg+xml');
        if (parsed.querySelector('parsererror') || headParsed.querySelector('parsererror')) {
          throw new Error('Некорректный SVG-файл куклы или головы');
        }
        const sourceSvg = parsed.documentElement;
        const headSvg = headParsed.documentElement;
        if (!sourceSvg || sourceSvg.localName !== 'svg' || !headSvg || headSvg.localName !== 'svg') {
          throw new Error('Не найден корневой SVG');
        }
        const oldHead = sourceSvg.querySelector('[id="head"]');
        const overlayHead = headSvg.querySelector('[id="head"]');
        if (!oldHead || !overlayHead) throw new Error('В SVG не найден слой головы для замены');
        if (overlayHead.getAttribute('data-pivot') !== '381,194') {
          throw new Error('Контрольная точка новой головы не совпадает с 2D-ригом');
        }
        if (headSvg.querySelector('image,video,foreignObject')) {
          throw new Error('Голова должна состоять только из векторных контуров');
        }
        const basePathCount = sourceSvg.querySelectorAll('path').length;
        const oldHeadPathCount = oldHead.querySelectorAll('path').length;
        const overlayPathCount = overlayHead.querySelectorAll('path').length;
        if (overlayPathCount !== 41) throw new Error('Векторная голова v1.12.0 должна содержать 41 контур');
        const svgRoot = document.importNode(sourceSvg, true);
        const currentHead = svgRoot.querySelector('[id="head"]');
        const importedHead = document.importNode(overlayHead, true);
        importedHead.setAttribute('data-face-revision', 'v1.12.0');
        currentHead.replaceWith(importedHead);
        const expectedPathCount = basePathCount - oldHeadPathCount + overlayPathCount;
        svgRoot.classList.add('gurny-2d-character');
        svgRoot.setAttribute('role','img');
        svgRoot.setAttribute('aria-label','Рисованный 2D-персонаж Владимира Борисовича Гурного');
        svgRoot.setAttribute('data-face-revision','v1.12.0');
        stage.querySelector('[data-gurny-svg]').replaceChildren(svgRoot);
        const report = window.Gurnov2D.attach(svgRoot);
        if (report.layers !== 17 || report.pathCount !== expectedPathCount) {
          throw new Error('Структура 2D-рига или замена головы не прошла проверку');
        }
        loaded = true;
        stage.dataset.avatarReady = 'true';
        stage.dataset.avatarFaceRevision = '1.12.0';
        setStatus(statusId, '2D-аватар загружен: ' + report.pathCount + ' контуров; лицо v1.12.0');
        play();
      })
      .catch(error => {
        const errorNode = document.createElement('div');
        errorNode.dataset.gurnyError = 'true';
        errorNode.textContent = 'Не удалось загрузить 2D-аватар. ' + (error.message || error);
        stage.querySelector('[data-gurny-svg]').replaceChildren(errorNode);
        stage.dataset.avatarError = 'true';
        setStatus(statusId, 'Ошибка загрузки 2D-аватара');
      });
    return api;
  }
  function upgrade(canvas) {
    if (!canvas || mounted.has(canvas)) return;
    const id = canvas.id || STAGE_ID;
    const statusId = canvas.dataset.status || 'championAvatarStatus';
    const aside = canvas.closest('.champion-avatar-stage');
    ensureStyle();
    if (aside) {
      aside.classList.add('gurny-2d-stage');
      aside.setAttribute('aria-label','Векторный 2D-образ Владимира Борисовича Гурного');
    }
    setStatus(statusId, 'Подготавливаю векторный 2D-аватар…');
    const stage = document.createElement('div');
    stage.id = id;
    stage.className = 'gurny-2d-avatar';
    stage.dataset.championAvatar = '';
    stage.dataset.avatarView = 'coach';
    stage.dataset.avatarPose = canvas.dataset.avatarPose || 'idle';
    stage.setAttribute('role','img');
    stage.setAttribute('aria-label','Векторный 2D-аватар Владимира Борисовича Гурного');
    const art = document.createElement('div');
    art.dataset.gurnySvg = 'true';
    stage.appendChild(art);
    canvas.replaceWith(stage);
    const api = createApi(stage, statusId);
    mounted.set(stage, api);
    active.set(stage, api);
  }
  function scan() {
    active.forEach((api, stage) => {
      if (!stage.isConnected) api.dispose();
    });
    document.querySelectorAll('[data-champion-avatar]').forEach(upgrade);
  }
  window.YZChampionAvatar = {
    profile: 'gurnov-svg-rig-v1.12.0',
    setPose(target, kind) {
      const element = typeof target === 'string' ? document.getElementById(target) : target;
      const api = element && mounted.get(element);
      if (api) api.setPose(kind);
    },
    setPaused(target, value) {
      const element = typeof target === 'string' ? document.getElementById(target) : target;
      const api = element && mounted.get(element);
      if (api) api.setPaused(value);
    },
    setVisible(target, value) {
      const element = typeof target === 'string' ? document.getElementById(target) : target;
      const api = element && mounted.get(element);
      if (api) api.setVisible(value);
    },
    refresh: scan
  };
  const root = document.getElementById('main') || document.body;
  new MutationObserver(scan).observe(root, {childList:true,subtree:true});
  scan();
})();
