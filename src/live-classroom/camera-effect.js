import { createPortraitProcessor } from './portrait-processor.js';
import { createFaceProcessor } from '../character-mask/face-processor.js';
import { drawCharacterFrame } from '../character-mask/draw.js';

export function supportsCameraEffects() {
  return typeof MediaStreamTrackProcessor === 'function' && typeof MediaStreamTrackGenerator === 'function' &&
    typeof VideoFrame === 'function' && typeof Worker === 'function' && typeof OffscreenCanvas === 'function' &&
    typeof createImageBitmap === 'function';
}

export async function createCameraEffect({ choice, character: initialCharacter, device, sourceTrack, getSettings, signal, onError }) {
  let source;
  let track;
  let reader;
  let writer;
  let processor;
  let face;
  let image;
  let character = initialCharacter;
  let stopped = false;
  let rendered = false;
  let frameTime = -Infinity;
  let resolveFirst;
  let rejectFirst;

  function stop(error = new DOMException('Camera effect stopped.', 'AbortError')) {
    if (stopped) return;
    stopped = true;
    signal.removeEventListener('abort', abort);
    processor?.close(error);
    face?.close(error);
    reader?.cancel().catch(() => {});
    writer?.abort().catch(() => {});
    track?.stop();
    source?.stop();
    image?.close();
    rejectFirst?.(error);
  }

  function abort() { stop(signal.reason); }

  try {
    signal.throwIfAborted();
    source = sourceTrack?.readyState === 'live' ? sourceTrack.clone() : null;
    if (!source) {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: {
        ...(device ? { deviceId: { exact: device } } : {}),
        width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 24 },
      } });
      [source] = stream.getVideoTracks();
    }
    if (!source) throw new Error('The camera did not provide video.');
    signal.throwIfAborted();
    signal.addEventListener('abort', abort, { once: true });
    if (choice && choice.id !== 'blur') {
      const response = await fetch(choice.image, { signal });
      if (!response.ok) throw new Error('The background image could not be opened.');
      const bitmap = await createImageBitmap(await response.blob());
      if (stopped) { bitmap.close(); signal.throwIfAborted(); }
      image = bitmap;
    }
    track = new MediaStreamTrackGenerator({ kind: 'video' });
    reader = new MediaStreamTrackProcessor({ track: source, maxBufferSize: 1 }).readable.getReader();
    writer = track.writable.getWriter();
    const effectSettings = () => {
      const settings = getSettings();
      return { ...settings, backdropColor: settings.backdropMode === 'solid' ? settings.backdropColor : null };
    };
    if (choice) processor = createPortraitProcessor(effectSettings().backdropColor);
    if (character) face = createFaceProcessor();
    const mask = face ? new OffscreenCanvas(1, 1) : null;
    const maskContext = mask?.getContext('2d', { alpha: false });
    await Promise.all([processor?.initialized, face?.initialized]);

    const first = new Promise((resolve, reject) => { resolveFirst = resolve; rejectFirst = reject; });
    const timeout = setTimeout(() => stop(new Error('The camera did not provide a preview.')), 5000);

    async function render() {
      while (!stopped) {
        const { value: frame, done } = await reader.read();
        if (done) throw new Error('The camera stopped.');
        try {
          if (frame.timestamp >= frameTime && frame.timestamp - frameTime < 27500) continue;
          frameTime = frame.timestamp;
          const scale = Math.min(1, 960 / frame.displayWidth, 720 / frame.displayHeight);
          let bitmap = await createImageBitmap(frame, {
            resizeWidth: Math.max(1, Math.round(frame.displayWidth * scale)),
            resizeHeight: Math.max(1, Math.round(frame.displayHeight * scale)),
          });
          let pose;
          try {
            if (face) ({ bitmap, pose } = await face.analyze(bitmap, performance.now()));
            if (processor) {
              const background = image;
              image = null;
              bitmap = await processor.process(bitmap, {
                ...effectSettings(), timestamp: frame.timestamp / 1000, effect: choice.id === 'blur' ? 'blur' : 'image',
              }, background);
            }
            if (mask) {
              if (mask.width !== bitmap.width || mask.height !== bitmap.height) {
                mask.width = bitmap.width;
                mask.height = bitmap.height;
              }
              drawCharacterFrame(maskContext, bitmap, pose, character);
            }
            const result = new VideoFrame(mask ?? bitmap, { timestamp: frame.timestamp });
            try { await writer.write(result); } finally { result.close(); }
          } finally { bitmap.close(); }
          rendered = true;
          resolveFirst();
        } finally { frame.close(); }
      }
    }

    render().catch(error => {
      if (stopped) return;
      stop(error);
      if (rendered) onError(error);
    });
    try { await first; } finally { clearTimeout(timeout); }
    return { track, source, device, choice, masked: Boolean(face), stop,
      setCharacter: value => { character = value; } };
  } catch (error) {
    stop(error);
    throw error;
  }
}
