/* Gurnov exercise-session catalog and finite sequence builder.
 * This module only composes already-authored SVG choreography. It does not
 * introduce new joint poses, synthetic voice, video, or camera-based scoring.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module && module.exports) module.exports = api;
  root.GurnovExerciseProgram = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const CATALOG = Object.freeze([
    Object.freeze({
      id: 'warm_up',
      label: 'Разминка рук и плеч',
      status: 'ready',
      choreography: Object.freeze(['warmup'])
    }),
    Object.freeze({
      id: 'march_in_place',
      label: 'Ходьба на месте',
      status: 'ready',
      choreography: Object.freeze(['march'])
    }),
    Object.freeze({
      id: 'torso_tilts_turns',
      label: 'Наклоны и повороты корпуса',
      status: 'ready',
      choreography: Object.freeze(['trunkside', 'twist'])
    }),
    Object.freeze({
      id: 'squat',
      label: 'Приседания',
      status: 'blocked',
      reason: 'Приседания остаются заблокированными до прохождения отдельного safety gate нижней части тела.',
      choreography: Object.freeze([])
    }),
    Object.freeze({
      id: 'lunges',
      label: 'Выпады',
      status: 'unsupported',
      reason: 'Для выпадов нет проверенной позы и хореографии в текущем SVG-риге.',
      choreography: Object.freeze([])
    }),
    Object.freeze({
      id: 'back_exercise',
      label: 'Упражнение для спины',
      status: 'unsupported',
      reason: 'Имеющийся наклон вперёд не подтверждает безопасное упражнение на укрепление или разгибание спины.',
      choreography: Object.freeze([])
    }),
    Object.freeze({
      id: 'breathing',
      label: 'Дыхательная гимнастика',
      status: 'instruction-only',
      reason: 'В текущем риге нет проверенного цикла вдоха и выдоха; доступна только инструкция без анимации дыхания.',
      choreography: Object.freeze([])
    })
  ]);

  const ALIASES = Object.freeze({
    warmup: 'warm_up',
    arm_warmup: 'warm_up',
    arms: 'warm_up',
    march: 'march_in_place',
    torso_mobility: 'torso_tilts_turns',
    trunk_mobility: 'torso_tilts_turns',
    squat: 'squat',
    lunge: 'lunges',
    lunges: 'lunges',
    back: 'back_exercise',
    breathing: 'breathing'
  });

  function fail(message, code, status) {
    const error = new Error(message);
    error.code = code;
    if (status) error.status = status;
    throw error;
  }

  function canonicalId(id) {
    const key = String(id == null ? '' : id).trim().toLowerCase();
    return ALIASES[key] || key;
  }

  function getExercise(id) {
    const key = canonicalId(id);
    const entry = CATALOG.find(item => item.id === key);
    if (!entry) return null;
    return {
      id: entry.id,
      label: entry.label,
      status: entry.status,
      reason: entry.reason || null,
      choreography: entry.choreography.slice()
    };
  }

  function listExercises() {
    return CATALOG.map(item => getExercise(item.id));
  }

  function cloneStep(step) {
    if (!step || typeof step !== 'object' || Array.isArray(step) ||
        !Object.prototype.hasOwnProperty.call(step, 'pose')) {
      fail('Хореография содержит некорректный шаг.', 'INVALID_CHOREOGRAPHY');
    }
    const copy = { ...step };
    if (step.pose && typeof step.pose === 'object' && !Array.isArray(step.pose)) {
      copy.pose = { ...step.pose };
    }
    return copy;
  }

  function buildSequence(id, repetitions, choreographyFactory) {
    const exercise = getExercise(id);
    if (!exercise) {
      fail('Неизвестное упражнение: ' + String(id), 'UNKNOWN_EXERCISE');
    }
    if (exercise.status !== 'ready') {
      fail(exercise.reason || 'Упражнение пока недоступно.', 'EXERCISE_NOT_READY', exercise.status);
    }
    const count = repetitions === undefined ? 1 : Number(repetitions);
    if (!Number.isInteger(count) || count < 1 || count > 30) {
      fail('Число повторов должно быть целым от 1 до 30.', 'INVALID_REPETITIONS');
    }
    if (typeof choreographyFactory !== 'function') {
      fail('Не передан генератор проверенной хореографии.', 'MISSING_CHOREOGRAPHY_FACTORY');
    }

    const oneRepetition = [];
    for (const kind of exercise.choreography) {
      const part = choreographyFactory(kind);
      if (!Array.isArray(part) || !part.length) {
        fail('Для движения нет последовательности: ' + kind, 'MISSING_CHOREOGRAPHY');
      }
      for (const step of part) oneRepetition.push(cloneStep(step));
    }
    if (!oneRepetition.length) {
      fail('Пустая последовательность упражнения.', 'EMPTY_EXERCISE');
    }

    const steps = [];
    for (let i = 0; i < count; i += 1) {
      for (const step of oneRepetition) steps.push(cloneStep(step));
    }
    const durationMs = steps.reduce((total, step) => {
      const duration = Number(step.duration || 0);
      const hold = Number(step.hold || 0);
      if (!Number.isFinite(duration) || duration < 0 ||
          !Number.isFinite(hold) || hold < 0) {
        fail('Длительность шага должна быть конечной и неотрицательной.', 'INVALID_STEP_TIMING');
      }
      return total + duration + hold;
    }, 0);

    return {
      id: exercise.id,
      label: exercise.label,
      repetitions: count,
      choreography: exercise.choreography.slice(),
      steps,
      durationMs
    };
  }

  return Object.freeze({ getExercise, listExercises, buildSequence });
});
