import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';
import { facePose } from './face-pose.js';

const assets = self.location.origin + '/assets/live-classroom-vision';
let landmarker;

async function start() {
  const files = await FilesetResolver.forVisionTasks(assets);
  landmarker = await FaceLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: assets + '/face_landmarker.task' },
    canvas: new OffscreenCanvas(1, 1),
    runningMode: 'VIDEO',
    outputFaceBlendshapes: true,
  });
  self.postMessage({ ready: true });
}

self.onmessage = ({ data: { bitmap, timestamp, measure } }) => {
  try {
    const result = landmarker.detectForVideo(bitmap, timestamp);
    const pose = facePose(result, bitmap.width, bitmap.height, measure);
    self.postMessage({ bitmap, pose }, [bitmap]);
  } catch {
    bitmap.close();
    self.postMessage({ error: true });
  }
};

start().catch(() => self.postMessage({ error: true }));
