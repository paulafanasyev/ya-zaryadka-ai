/* Gurnov 2D SVG stage adapter for the Ya-Zaryadka Champion session. */
(() => {
  'use strict';
  const STAGE_ID = 'championCoachAvatar';
  const SCRIPT_URL = new URL('gurnov-puppet.svg.gz.b64', import.meta.url);
  const HEAD_URL = new URL('gurnov-puppet-head-layered-v1.22.0.svg', import.meta.url);
  const HEAD_LEFT_URL = new URL('gurnov-puppet-head-profile-left-layered-v1.0.svg', import.meta.url);
  const HEAD_RIGHT_URL = new URL('gurnov-puppet-head-profile-right-layered-v1.0.svg', import.meta.url);
  const SVG_NS = 'http://www.w3.org/2000/svg';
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
          {pose:'neck_left',duration:650,hold:220},
          {pose:'neck_right',duration:650,hold:220},
          {pose:'neutral',duration:360,hold:120}
        ];
      case 'twist':
        return [
          {pose:'twist_left',duration:600,hold:160},
          {pose:'twist_right',duration:600,hold:160},
          {pose:'arms_out',duration:360,hold:120},
          {pose:'neutral',duration:420,hold:180}
        ];
      case 'arms':
      case 'armraise':
      case 'arm_raise':
      case 'warmup':
        return [
          {pose:'neutral',duration:420,hold:100},
          {pose:'arms_out',duration:520,hold:120},
          {pose:'arms_high_v',duration:520,hold:100},
          {pose:'arms_up',duration:620,hold:220},
          {pose:'arms_high_v_release',duration:520,hold:120},
          {pose:'arms_out',duration:620,hold:140},
          {pose:'arms_down_soft',duration:460,hold:100},
          {pose:'neutral',duration:520,hold:320}
        ];
      case 'trunkside':
      case 'trunk':
        return [
          {pose:'bend_left',duration:720,hold:180},
          {pose:'bend_right',duration:720,hold:180},
          {pose:'neutral',duration:380,hold:100}
        ];
      case 'trunkforwardback':
      case 'toes':
        return [
          {pose:'trunk_forward',duration:720,hold:220},
          {pose:'trunk_forward_soft',duration:620,hold:160},
          {pose:'neutral',duration:520,hold:160}
        ];
      case 'squat':
        return [
          {pose:'squat_half',duration:500,hold:120},
          {pose:'squat',duration:650,hold:220},
          {pose:'squat_half',duration:500,hold:120},
          {pose:'neutral',duration:600,hold:220}
        ];
      case 'march':
        return [
          {pose:'march_left',duration:360,hold:100},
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
  function parseHeadAsset(source, view, expectedPathCount) {
    const parsed = new DOMParser().parseFromString(source, 'image/svg+xml');
    if (parsed.querySelector('parsererror') || parsed.documentElement.localName !== 'svg') {
      throw new Error('Некорректный SVG головы: ' + view);
    }
    const root = parsed.documentElement;
    const group = root.querySelector('[id="head"]');
    if (!group || group.getAttribute('data-pivot') !== '381,194') {
      throw new Error('Неверная точка крепления головы: ' + view);
    }
    if (group.querySelector('image,video,foreignObject') || /(?:href|xlink:href)="https?:/i.test(group.outerHTML)) {
      throw new Error('Ракурс должен состоять только из локальных векторных контуров: ' + view);
    }
    const pathCount = group.querySelectorAll('path').length;
    if (pathCount !== expectedPathCount) {
      throw new Error('Неверное число контуров для ' + view + ': ' + pathCount);
    }
    if (view === 'left_profile' &&
        (group.getAttribute('data-view') !== 'true-left-profile' ||
         group.getAttribute('data-source-photo') !== 'PHOTO-2026-11-04-10-09-49-4.jpg')) {
      throw new Error('Левый профиль не привязан к эталонному фото №6');
    }
    if (view === 'right_profile' &&
        (group.getAttribute('data-view') !== 'true-right-profile' ||
         group.getAttribute('data-source-photo') !== 'PHOTO-2026-11-04-10-09-49-12.jpg' ||
         group.hasAttribute('transform'))) {
      throw new Error('Правый профиль должен быть независимым видом по фото №14');
    }
    return group;
  }

  function addJointCaps(svgRoot) {
    const caps = [
      {
        group: 'arm_left_forearm',
        id: 'elbow-left',
        d: 'M242 402 C249 395 271 395 278 402 C284 410 284 433 277 441 C270 449 250 449 243 441 C236 433 236 410 242 402Z'
      },
      {
        group: 'arm_right_forearm',
        id: 'elbow-right',
        d: 'M490 402 C497 395 519 395 526 402 C532 410 532 433 525 441 C518 449 498 449 491 441 C484 433 484 410 490 402Z'
      }
    ];
    for (const cap of caps) {
      const group = svgRoot.querySelector('[id="' + cap.group + '"]');
      if (!group) throw new Error('Не найдена группа локтевого сустава: ' + cap.group);
      if (group.querySelector('[data-joint-cap="' + cap.id + '"]')) continue;
      const path = document.createElementNS(SVG_NS, 'path');
      path.setAttribute('data-joint-cap', cap.id);
      path.setAttribute('fill', '#0149b1');
      path.setAttribute('fill-rule', 'nonzero');
      path.setAttribute('d', cap.d);
      group.insertBefore(path, group.firstChild);
    }
    return caps.length;
  }

  function createHeadViewController(headGroup, views) {
    let currentView = 'front';
    let activeLayer = null;
    let transition = null;
    let frame = 0;
    let disposed = false;
    const templates = Object.fromEntries(
      Object.entries(views).map(([view, group]) => [
        view,
        Array.from(group.childNodes).map(node => node.cloneNode(true))
      ])
    );

    function makeLayer(view) {
      const layer = document.createElementNS(SVG_NS, 'g');
      layer.setAttribute('data-head-view-layer', view);
      layer.setAttribute('data-head-view', view);
      layer.setAttribute('opacity', '1');
      for (const template of templates[view]) {
        layer.appendChild(template.cloneNode(true));
      }
      return layer;
    }

    function settleTransition() {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      if (!transition) return;
      const pending = transition;
      const fromOpacity = Number(pending.from.getAttribute('opacity') || 0);
      const toOpacity = Number(pending.to.getAttribute('opacity') || 0);
      const chosen = toOpacity >= fromOpacity ? pending.to : pending.from;
      for (const child of Array.from(headGroup.children)) {
        if (child !== chosen) child.remove();
      }
      chosen.setAttribute('opacity', '1');
      activeLayer = chosen;
      currentView = chosen.getAttribute('data-head-view-layer');
      headGroup.setAttribute('data-active-head-view', currentView);
      transition = null;
      pending.resolve(false);
    }

    function setHeadView(view, duration = 260) {
      if (disposed) return Promise.reject(new Error('Переключатель ракурса уже закрыт'));
      if (!Object.prototype.hasOwnProperty.call(views, view)) {
        return Promise.reject(new Error('Неизвестный ракурс головы: ' + view));
      }
      settleTransition();
      if (view === currentView && activeLayer) return Promise.resolve(false);
      if (!activeLayer) {
        activeLayer = makeLayer('front');
        headGroup.replaceChildren(activeLayer);
        currentView = 'front';
      }
      const from = activeLayer;
      const to = makeLayer(view);
      to.setAttribute('opacity', '0');
      headGroup.appendChild(to);
      const ms = Math.max(0, Number(duration) || 0);
      if (!ms) {
        from.remove();
        to.setAttribute('opacity', '1');
        activeLayer = to;
        currentView = view;
        headGroup.setAttribute('data-active-head-view', view);
        return Promise.resolve(true);
      }
      const start = performance.now();
      return new Promise(resolve => {
        transition = {from, to, resolve};
        const tick = now => {
          if (disposed || !transition || transition.to !== to) return;
          const t = Math.min(1, Math.max(0, (now - start) / ms));
          const eased = t * t * (3 - 2 * t);
          from.setAttribute('opacity', String(1 - eased));
          to.setAttribute('opacity', String(eased));
          if (t < 1) {
            frame = requestAnimationFrame(tick);
            return;
          }
          frame = 0;
          from.remove();
          to.setAttribute('opacity', '1');
          activeLayer = to;
          currentView = view;
          headGroup.setAttribute('data-active-head-view', view);
          transition = null;
          resolve(true);
        };
        frame = requestAnimationFrame(tick);
      });
    }

    activeLayer = makeLayer('front');
    headGroup.replaceChildren(activeLayer);
    headGroup.setAttribute('data-active-head-view', 'front');

    return {
      setHeadView,
      getState() { return {view: currentView, transitioning: !!transition}; },
      getActiveLayer() { return activeLayer; },
      dispose() {
        disposed = true;
        if (frame) cancelAnimationFrame(frame);
        frame = 0;
        if (transition) {
          transition.resolve(false);
          transition = null;
        }
      }
    };
  }

  function playbackAction(paused, visible, restartPending) {
    if (paused || !visible) return 'pause';
    return restartPending ? 'play' : 'resume';
  }

  function initialPlaybackState(dataset) {
    const data = dataset || {};
    return {
      activePose: data.avatarPose || 'idle',
      paused: data.avatarPaused === 'true',
      visible: data.avatarVisible !== 'false'
    };
  }

  function createApi(stage, statusId) {
    const initial = initialPlaybackState(stage.dataset);
    let activePose = initial.activePose;
    let paused = initial.paused, visible = initial.visible, loaded = false, destroyed = false, headController = null, faceExpressionRig = null, faceBlinkTimer = 0, restartPending = true;
    let sequenceMode = 'loop', sequenceSteps = null, sequenceRevision = 0;
    let activeExerciseId = null, activeExerciseRepetitions = 0, exerciseResolve = null;
    function settleExercise(result) {
      if (!exerciseResolve) return;
      const resolve = exerciseResolve;
      exerciseResolve = null;
      resolve(result);
    }
    function stop() {
      if (window.Gurnov2D) window.Gurnov2D.stopSequence();
    }
    function attachFaceExpression() {
      if (faceBlinkTimer) clearTimeout(faceBlinkTimer);
      faceBlinkTimer = 0;
      if (faceExpressionRig) faceExpressionRig.dispose();
      faceExpressionRig = null;
      if (!window.GurnovFaceExpression || !headController) return false;
      const view = headController.getState().view;
      if (!['front', 'left_profile', 'right_profile'].includes(view)) return false;
      const layer = headController.getActiveLayer();
      if (!layer) return false;
      faceExpressionRig = window.GurnovFaceExpression.attach({
        getElementById(id) { return layer.querySelector('[id="' + id + '"]'); }
      }, {view});
      faceExpressionRig.setExpression(activePose === 'idle' ? 'neutral' : 'attentive', 260).catch(() => {});
      const scheduleBlink = () => {
        if (!faceExpressionRig || destroyed || headController.getState().view !== view) return;
        faceBlinkTimer = setTimeout(() => {
          faceBlinkTimer = 0;
          if (!faceExpressionRig) return;
          faceExpressionRig.blink(180).finally(scheduleBlink);
        }, 4800);
      };
      scheduleBlink();
      return true;
    }
    function syncPlayback() {
      if (!loaded || destroyed || !window.Gurnov2D) return;
      const action = playbackAction(paused, visible, restartPending);
      if (action === 'pause') {
        window.Gurnov2D.pauseSequence();
        return;
      }
      if (action === 'play') {
        const revision = ++sequenceRevision;
        const mode = sequenceMode;
        const steps = sequenceSteps || choreography(activePose);
        restartPending = false;
        stop();
        window.Gurnov2D.playSequence(steps, mode === 'loop').then(() => {
          if (revision !== sequenceRevision || destroyed || mode !== 'finite') return;
          settleExercise(true);
          activePose = 'idle';
          stage.dataset.avatarPose = 'idle';
          activeExerciseId = null;
          activeExerciseRepetitions = 0;
          sequenceMode = 'loop';
          sequenceSteps = choreography('idle');
          restartPending = true;
          syncPlayback();
        }).catch(error => {
          if (revision !== sequenceRevision || destroyed) return;
          setStatus(statusId, 'Ошибка анимации: ' + (error.message || error));
          if (mode === 'finite') settleExercise(false);
        });
        return;
      }
      window.Gurnov2D.resumeSequence();
    }
    const api = {
      setPose(kind) {
        sequenceRevision++;
        settleExercise(false);
        sequenceMode = 'loop';
        sequenceSteps = null;
        activeExerciseId = null;
        activeExerciseRepetitions = 0;
        activePose = String(kind || 'idle');
        stage.dataset.avatarPose = activePose;
        if (faceExpressionRig) faceExpressionRig.setExpression(activePose === 'idle' ? 'neutral' : 'attentive', 300).catch(() => {});
        restartPending = true;
        stop();
        syncPlayback();
      },
      playExercise(exerciseId, repetitions = 1) {
        if (!loaded || destroyed) return Promise.reject(new Error('2D-аватар ещё не готов.'));
        if (!window.GurnovExerciseProgram) return Promise.reject(new Error('Каталог упражнений не загружен.'));
        let plan;
        try {
          plan = window.GurnovExerciseProgram.buildSequence(exerciseId, repetitions, choreography);
        } catch (error) {
          return Promise.reject(error);
        }
        sequenceRevision++;
        settleExercise(false);
        stop();
        activePose = plan.id;
        stage.dataset.avatarPose = activePose;
        activeExerciseId = plan.id;
        activeExerciseRepetitions = plan.repetitions;
        sequenceMode = 'finite';
        sequenceSteps = plan.steps;
        restartPending = true;
        const completion = new Promise(resolve => { exerciseResolve = resolve; });
        syncPlayback();
        return completion;
      },
      setHeadView(view, duration) {
        if (!headController) return Promise.reject(new Error('Голова ещё загружается'));
        if (faceBlinkTimer) clearTimeout(faceBlinkTimer);
        faceBlinkTimer = 0;
        if (faceExpressionRig) { faceExpressionRig.dispose(); faceExpressionRig = null; }
        return headController.setHeadView(view, duration).then(changed => {
          attachFaceExpression();
          return changed;
        });
      },
      setExpression(name, duration) {
        if (headController && !['front', 'left_profile', 'right_profile'].includes(headController.getState().view)) return Promise.resolve(false);
        if (!faceExpressionRig) attachFaceExpression();
        if (!faceExpressionRig) return Promise.reject(new Error('Контроллер мимики не загружен'));
        return faceExpressionRig.setExpression(name, duration);
      },
      startSpeaking() {
        if (headController && !['front', 'left_profile', 'right_profile'].includes(headController.getState().view)) return false;
        if (!faceExpressionRig) attachFaceExpression();
        if (!faceExpressionRig) throw new Error('Контроллер мимики не загружен');
        return faceExpressionRig.startSpeaking();
      },
      stopSpeaking(duration) {
        if (!faceExpressionRig) return Promise.resolve(false);
        return faceExpressionRig.stopSpeaking(duration);
      },
      blink(duration) {
        if (headController && !['front', 'left_profile', 'right_profile'].includes(headController.getState().view)) return Promise.resolve(false);
        if (!faceExpressionRig) attachFaceExpression();
        if (!faceExpressionRig) return Promise.reject(new Error('Контроллер мимики не загружен'));
        return faceExpressionRig.blink(duration);
      },
      setPaused(value) {
        const next = !!value;
        if (next === paused) return;
        paused = next;
        stage.dataset.avatarPaused = paused ? 'true' : 'false';
        syncPlayback();
      },
      setVisible(value) {
        const next = !!value;
        if (next === visible) return;
        visible = next;
        stage.dataset.avatarVisible = visible ? 'true' : 'false';
        syncPlayback();
      },
      dispose() {
        destroyed = true;
        sequenceRevision++;
        settleExercise(false);
        if (headController) headController.dispose();
        if (faceBlinkTimer) clearTimeout(faceBlinkTimer);
        faceBlinkTimer = 0;
        if (faceExpressionRig) faceExpressionRig.dispose();
        faceExpressionRig = null;
        stop();
        active.delete(stage);
        mounted.delete(stage);
      },
      getState() { return {loaded,activePose,paused,visible,restartPending,playbackMode:sequenceMode,activeExerciseId,activeExerciseRepetitions,faceExpression: !!faceExpressionRig,headView:headController ? headController.getState() : {view:'front',transitioning:false}}; }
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
        }),
      fetch(HEAD_LEFT_URL, {credentials:'same-origin',cache:'force-cache'})
        .then(response => {
          if (!response.ok) throw new Error('HTTP ' + response.status + ' при загрузке левого профиля');
          return response.text();
        }),
      fetch(HEAD_RIGHT_URL, {credentials:'same-origin',cache:'force-cache'})
        .then(response => {
          if (!response.ok) throw new Error('HTTP ' + response.status + ' при загрузке правого профиля');
          return response.text();
        })
    ])
      .then(([source, headSource, leftSource, rightSource]) => {
        const parsed = new DOMParser().parseFromString(source, 'image/svg+xml');
        if (parsed.querySelector('parsererror') || parsed.documentElement.localName !== 'svg') {
          throw new Error('Некорректный SVG-файл полнофигурной куклы');
        }
        const sourceSvg = parsed.documentElement;
        const frontView = parseHeadAsset(headSource, 'front', 41);
        const leftView = parseHeadAsset(leftSource, 'left_profile', 30);
        const rightView = parseHeadAsset(rightSource, 'right_profile', 30);
        const oldHead = sourceSvg.querySelector('[id="head"]');
        if (!oldHead) throw new Error('В SVG не найден слой головы для замены');
        const basePathCount = sourceSvg.querySelectorAll('path').length;
        const oldHeadPathCount = oldHead.querySelectorAll('path').length;
        const overlayPathCount = frontView.querySelectorAll('path').length;
        const svgRoot = document.importNode(sourceSvg, true);
        const currentHead = svgRoot.querySelector('[id="head"]');
        const importedHead = document.importNode(frontView, true);
        importedHead.setAttribute('data-face-revision', 'v1.42.0');
        const expectedPathCount = basePathCount - oldHeadPathCount + overlayPathCount;
        currentHead.replaceWith(importedHead);
        headController = createHeadViewController(importedHead, {
          front: importedHead,
          left_profile: leftView,
          right_profile: rightView
        });
        const jointCapCount = addJointCaps(svgRoot);
        const expectedRuntimePathCount = expectedPathCount + jointCapCount;
        svgRoot.classList.add('gurny-2d-character');
        svgRoot.setAttribute('role','img');
        svgRoot.setAttribute('aria-label','Рисованный 2D-персонаж Владимира Борисовича Гурного');
        svgRoot.setAttribute('data-face-revision','v1.42.0');
        stage.querySelector('[data-gurny-svg]').replaceChildren(svgRoot);
        const report = window.Gurnov2D.attach(svgRoot);
        if (!attachFaceExpression()) throw new Error('Не удалось подключить анимированные слои лица Гурнова');
        if (report.layers !== 17 || report.pathCount !== expectedRuntimePathCount) {
          throw new Error('Структура 2D-рига или замена головы не прошла проверку');
        }
        loaded = true;
        stage.dataset.avatarMotionRevision = '1.19.0';
        stage.dataset.avatarReady = 'true';
        stage.dataset.avatarFaceRevision = '1.42.0';
        stage.dataset.avatarExpressionRevision = '1.22.0';
        setStatus(statusId, '2D-аватар загружен: ' + report.pathCount + ' контуров; лицо v1.42.0, мимика трёх 2D-ракурсов v1.22.0');
        syncPlayback();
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
    stage.dataset.avatarPaused = canvas.dataset.avatarPaused || 'false';
    stage.dataset.avatarVisible = canvas.dataset.avatarVisible || 'true';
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
    profile: 'gurnov-svg-rig-v1.19.0',
    setPose(target, kind) {
      const element = typeof target === 'string' ? document.getElementById(target) : target;
      const api = element && mounted.get(element);
      if (api) api.setPose(kind);
    },
    playExercise(target, exerciseId, repetitions = 1) {
      const element = typeof target === 'string' ? document.getElementById(target) : target;
      const api = element && mounted.get(element);
      return api ? api.playExercise(exerciseId, repetitions) : Promise.reject(new Error('2D-аватар не найден'));
    },
    setHeadView(target, view, duration) {
      const element = typeof target === 'string' ? document.getElementById(target) : target;
      const api = element && mounted.get(element);
      return api ? api.setHeadView(view, duration) : Promise.reject(new Error('2D-аватар не найден'));
    },
    setExpression(target, name, duration) {
      const element = typeof target === 'string' ? document.getElementById(target) : target;
      const api = element && mounted.get(element);
      return api ? api.setExpression(name, duration) : Promise.reject(new Error('2D-аватар не найден'));
    },
    startSpeaking(target) {
      const element = typeof target === 'string' ? document.getElementById(target) : target;
      const api = element && mounted.get(element);
      return api ? api.startSpeaking() : false;
    },
    stopSpeaking(target, duration) {
      const element = typeof target === 'string' ? document.getElementById(target) : target;
      const api = element && mounted.get(element);
      return api ? api.stopSpeaking(duration) : Promise.reject(new Error('2D-аватар не найден'));
    },
    blink(target, duration) {
      const element = typeof target === 'string' ? document.getElementById(target) : target;
      const api = element && mounted.get(element);
      return api ? api.blink(duration) : Promise.reject(new Error('2D-аватар не найден'));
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
