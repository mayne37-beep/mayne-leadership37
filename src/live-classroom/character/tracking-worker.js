import { FilesetResolver, HolisticLandmarker } from '@mediapipe/tasks-vision';
import { facePosition, shoulderPosition } from './motion.js';

const base = self.location.origin + '/assets/live-classroom-vision';
let tracker;
let shoulderCenter;

async function start() {
  const wasm = await FilesetResolver.forVisionTasks(base);
  tracker = await HolisticLandmarker.createFromOptions(wasm, {
    baseOptions: { modelAssetPath: base + '/holistic_landmarker.task' },
    canvas: new OffscreenCanvas(1, 1),
    runningMode: 'VIDEO',
    outputFaceBlendshapes: true,
  });
  self.postMessage({ ready: true });
}

function sample({ bitmap, timestamp, recenter }) {
  if (recenter) shoulderCenter = null;
  const ratio = bitmap.height / bitmap.width;
  tracker.detectForVideo(bitmap, timestamp, result => {
    const face = result.faceLandmarks?.[0];
    const body = result.poseLandmarks?.[0];
    const shoulder = shoulderPosition(body, ratio);
    if (!shoulderCenter && shoulder) shoulderCenter = shoulder;
    const offset = shoulder && shoulderCenter ? {
      x: (shoulderCenter.x - shoulder.x) / shoulder.scale,
      y: (shoulder.y - shoulderCenter.y) * ratio / shoulder.scale,
      tilt: shoulder.tilt - shoulderCenter.tilt,
    } : null;
    self.postMessage({
      face: face?.length ? facePosition(face, ratio) : null,
      shapes: result.faceBlendshapes?.[0]?.categories ?? [],
      shoulder: offset,
    });
  });
}

self.onmessage = ({ data }) => {
  if (!data.bitmap) return;
  try { sample(data); }
  catch { self.postMessage({ error: true }); }
  finally { data.bitmap.close(); }
};

start().catch(() => self.postMessage({ error: true }));
