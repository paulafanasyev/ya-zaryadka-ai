import { mouthFrameAtAudioTime } from "./audio-mouth-cues.mjs";

/**
 * Bind an SVG mouth-frame attribute to a media element's playback clock.
 * The animation-frame loop samples audio.currentTime; media events keep seeks,
 * pauses, ended state and metadata changes correct without a wall-clock timer.
 */
export function attachAudioMouthPlayback({
  audio,
  svgRoot,
  track,
  requestFrame,
  cancelFrame
}) {
  if (!audio || typeof audio.addEventListener !== "function" ||
      typeof audio.removeEventListener !== "function") {
    throw new TypeError("audio must be an EventTarget-like media element");
  }
  if (!svgRoot || typeof svgRoot.setAttribute !== "function") {
    throw new TypeError("svgRoot must support setAttribute");
  }
  if (typeof requestFrame !== "function" || typeof cancelFrame !== "function") {
    throw new TypeError("requestFrame and cancelFrame must be functions");
  }

  let frameHandle = null;
  let disposed = false;

  const render = () => {
    if (disposed) return;
    const frame = audio.ended
      ? "closed"
      : mouthFrameAtAudioTime(track, audio.currentTime);
    svgRoot.setAttribute("data-mouth-frame", frame);
  };

  const stopLoop = () => {
    if (frameHandle !== null) {
      cancelFrame(frameHandle);
      frameHandle = null;
    }
  };

  const tick = () => {
    frameHandle = null;
    if (disposed) return;
    render();
    if (!audio.paused && !audio.ended) {
      frameHandle = requestFrame(tick);
    }
  };

  const startLoop = () => {
    if (disposed || audio.paused || audio.ended || frameHandle !== null) return;
    render();
    frameHandle = requestFrame(tick);
  };

  const sync = () => {
    render();
    if (!audio.paused && !audio.ended) startLoop();
  };

  const onPause = () => {
    stopLoop();
    render();
  };
  const onEnded = () => {
    stopLoop();
    svgRoot.setAttribute("data-mouth-frame", "closed");
  };

  const listeners = [
    ["play", startLoop],
    ["playing", startLoop],
    ["timeupdate", sync],
    ["seeking", sync],
    ["seeked", sync],
    ["ratechange", sync],
    ["loadedmetadata", sync],
    ["durationchange", sync],
    ["pause", onPause],
    ["ended", onEnded]
  ];

  for (const [type, listener] of listeners) audio.addEventListener(type, listener);
  render();
  if (!audio.paused && !audio.ended) startLoop();

  return () => {
    if (disposed) return;
    disposed = true;
    stopLoop();
    for (const [type, listener] of listeners) audio.removeEventListener(type, listener);
  };
}
