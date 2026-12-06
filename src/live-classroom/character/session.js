import { assetBase } from './catalog.js';
import { loadImage } from './images.js';
import { findCharacter, findScene } from './preferences.js';
import { clamp, facePose, isCartoonGroup, neutralPose, previewArms, previewPose, restingArms, smoothArms, softenPose, tuneExpressions } from './motion.js';
import { drawMotionPortrait, makePortraitRenderer, paintBackdrop, prepareGestureArtwork } from './render.js';

const workerPath = '/assets/live-classroom-character-tracking.js?v=1';
const width = 960;
const height = 540;
const sampleInterval = 38;
const frameInterval = 1000 / 30 - 2;

export function supportsCharacterVideo() {
  return typeof HTMLCanvasElement.prototype.captureStream === 'function' && typeof createImageBitmap === 'function' &&
    typeof Worker === 'function' && typeof OffscreenCanvas === 'function' && Boolean(navigator.mediaDevices?.getUserMedia);
}

export async function createCharacterSession({ preferences, camera, customBackground, signal, onStatus, onError, demo = false }) {
  const stage = document.createElement('canvas');
  stage.width = width;
  stage.height = height;
  const ctx = stage.getContext('2d', { alpha: false });
  const backdrop = document.createElement('canvas');
  backdrop.width = width;
  backdrop.height = height;
  const backdropCtx = backdrop.getContext('2d', { alpha: false });
  if (!ctx || !backdropCtx || !supportsCharacterVideo()) throw new Error('Character video requires a current browser with camera and canvas support.');
  const renderer = makePortraitRenderer(width, height);
  const video = Object.assign(document.createElement('video'), { muted: true, playsInline: true });

  let source;
  let track;
  let worker;
  let animation;
  let workerTimeout;
  let stopped = false;
  let lastDraw = -Infinity;
  let lastSample = -Infinity;
  let lastVideo = -1;
  let lastResult;
  let inFlight = false;
  let configured = 0;
  let character;
  let scene;
  let background;
  let selected = preferences;
  let baseline = preferences.center;
  let recenterPending = false;
  let shoulder;
  let measurement = null;
  let lastStatus;
  const movement = neutralPose();
  const arms = restingArms();
  const start = performance.now();

  function stop() {
    if (stopped) return;
    stopped = true;
    signal.removeEventListener('abort', stop);
    cancelAnimationFrame(animation);
    clearTimeout(workerTimeout);
    worker?.terminate();
    renderer?.close();
    video.pause();
    video.srcObject = null;
    track?.stop();
    source?.stop();
  }

  function fail() {
    if (stopped) return;
    stop();
    onError('Character tracking stopped. Turn Character Studio back on to retry.');
  }

  function status(message) {
    if (message !== lastStatus) { lastStatus = message; onStatus(message); }
  }

  async function configure(next, custom) {
    selected = next;
    const version = ++configured;
    const nextCharacter = findCharacter(next.character);
    const nextScene = next.scene === 'custom' && custom ? { key: 'custom', src: custom } : findScene(next.scene);
    const [photo, nextBackground] = await Promise.all([
      character?.id === nextCharacter.id ? character.image : loadImage(assetBase + nextCharacter.src),
      nextScene.src ? loadImage(nextScene.key === 'custom' ? nextScene.src : assetBase + nextScene.src) : null,
    ]);
    if (stopped || version !== configured) return;
    if (character?.id !== nextCharacter.id) character = { ...nextCharacter, image: photo };
    if (scene?.key !== nextScene.key || background !== nextBackground) {
      scene = nextScene;
      background = nextBackground;
      paintBackdrop(backdropCtx, background, width, height, scene.key);
    }
    if (track) paint(performance.now(), true);
  }

  function getTarget(now) {
    if (demo) return previewPose(now - start, isCartoonGroup(character.group));
    const face = measurement?.face;
    if (!face || now - lastResult > 550) {
      const idle = neutralPose();
      const blink = (now - start) % 4700;
      idle.blinkL = idle.blinkR = Math.max(0, 1 - Math.abs(blink - 4050) / 85);
      return idle;
    }
    baseline ??= face;
    return tuneExpressions(facePose(face, baseline, measurement.shapes, character.group), selected.strength);
  }

  function paint(now, force = false) {
    if (!force && now - lastDraw < frameInterval) return;
    const elapsed = Math.min(125, now - lastDraw);
    lastDraw = now;
    const cartoon = isCartoonGroup(character.group);
    const target = getTarget(now);
    const hasBody = now - lastResult < 550 && measurement?.shoulder;
    shoulder = hasBody ? measurement.shoulder : null;
    target.shoulderX = clamp(shoulder?.x ?? 0, -.55, .55);
    target.shoulderY = clamp(shoulder?.y ?? 0, -.47, .47);
    target.shoulderTilt = clamp(shoulder?.tilt ?? 0, -.44, .44);
    softenPose(movement, target, elapsed, cartoon);
    const rest = restingArms();
    const liveArms = now - lastResult < 550 ? measurement?.arms : null;
    const targets = selected.hands && demo ? previewArms(now - start) :
      rest.map((arm, i) => selected.hands && liveArms?.[i] ? liveArms[i] : arm);
    smoothArms(arms, targets, elapsed, 1);
    ctx.drawImage(backdrop, 0, 0);
    drawMotionPortrait(ctx, renderer, character, scene, movement, width, height, { scale: selected.framing }, arms);
    track?.requestFrame?.();
  }

  async function sample(now) {
    if (inFlight || video.readyState < 2 || video.currentTime === lastVideo || now - lastSample < sampleInterval) return;
    inFlight = true;
    lastVideo = video.currentTime;
    lastSample = now;
    try {
      const ratio = Math.min(1, 480 / video.videoWidth, 480 / video.videoHeight);
      const bitmap = await createImageBitmap(video, {
        resizeWidth: Math.max(1, Math.round(video.videoWidth * ratio)),
        resizeHeight: Math.max(1, Math.round(video.videoHeight * ratio)),
      });
      if (stopped) { bitmap.close(); return; }
      try { worker.postMessage({ bitmap, timestamp: now, recenter: recenterPending, hands: selected.hands }, [bitmap]); }
      catch (error) { bitmap.close(); throw error; }
      recenterPending = false;
      workerTimeout = setTimeout(fail, 8000);
    } catch (error) {
      inFlight = false;
      if (error.name !== 'InvalidStateError') fail();
    }
  }

  function render(now) {
    if (stopped) return;
    try {
      if (!demo) void sample(now);
      paint(now);
      animation = requestAnimationFrame(render);
    } catch { fail(); }
  }

  function startWorker() {
    return new Promise((resolve, reject) => {
      worker = new Worker(workerPath);
      const startupFailed = () => reject(new Error('Character tracking could not load. Check the connection and try again.'));
      workerTimeout = setTimeout(startupFailed, 28000);
      signal.addEventListener('abort', () => reject(signal.reason), { once: true });
      worker.onerror = startupFailed;
      worker.onmessage = ({ data }) => {
        if (data.error) { startupFailed(); return; }
        if (!data.ready) return;
        clearTimeout(workerTimeout);
        worker.onerror = fail;
        worker.onmessage = ({ data: result }) => {
          clearTimeout(workerTimeout);
          if (result.error) { fail(); return; }
          inFlight = false;
          measurement = result;
          lastResult = performance.now();
          status(!result.face ? 'Fit your face and shoulders in the camera frame.' :
            result.fingers ? 'Tracking face, body and hands' : result.shoulder ?
              'Tracking face and shoulders. Bring your hands into view.' : 'Tracking face. Sit back to include your shoulders.');
        };
        resolve();
      };
    });
  }

  try {
    signal.throwIfAborted();
    signal.addEventListener('abort', stop, { once: true });
    await Promise.all([
      configure(preferences, customBackground),
      prepareGestureArtwork(),
      ...(demo ? [] : [startWorker(), (async () => {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: {
          ...(camera ? { deviceId: { exact: camera } } : { facingMode: { ideal: 'user' } }),
          width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30, max: 30 },
        } });
        if (stopped || signal.aborted) { stream.getTracks().forEach(item => item.stop()); signal.throwIfAborted(); return; }
        [source] = stream.getVideoTracks();
        if (!source) throw new Error('The camera did not provide video.');
        source.addEventListener('ended', fail, { once: true });
        video.srcObject = stream;
        await video.play();
      })()]),
    ]);
    signal.throwIfAborted();
    if (stopped) throw new Error('The camera stopped while preparing the character.');
    paint(start, true);
    [track] = stage.captureStream(30).getVideoTracks();
    if (!track) throw new Error('The animated camera track could not be created.');
    track.contentHint = 'motion';
    track.addEventListener('ended', fail, { once: true });
    status(demo ? 'Sample animation' : 'Looking for your face…');
    animation = requestAnimationFrame(render);
    return {
      track, stop, configure,
      recenter() {
        if (!measurement?.face || performance.now() - lastResult > 550) return null;
        baseline = measurement.face;
        recenterPending = true;
        return baseline;
      },
    };
  } catch (error) {
    stop();
    throw error;
  }
}
