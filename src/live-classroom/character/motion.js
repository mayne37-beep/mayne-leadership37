// Map browser landmarks to the original Roleplay Camera animation rig.
export const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const positive = value => clamp(value, 0, 1);

export function neutralPose() {
  return {
    x: 0, y: 0, roll: 0, yaw: 0, pitch: 0, zoom: 0, jaw: 0, shoulderX: 0, shoulderY: 0, shoulderTilt: 0,
    blinkL: 0, blinkR: 0, smile: 0, round: 0, browL: 0, browR: 0, browCenter: 0,
    lookLX: 0, lookRX: 0, lookLY: 0, lookRY: 0, wideL: 0, wideR: 0,
    squintL: 0, squintR: 0, smileL: 0, smileR: 0, frownL: 0, frownR: 0, press: 0, stretch: 0
  };
}

function cameraHeadAngles(matrix) {
  const m = matrix?.data;
  if (m?.length !== 16 || !m.every(Number.isFinite)) return null;
  // The affine translation identifies the storage order used by the vision runtime.
  const columnMajor = Math.hypot(m[12], m[13], m[14]) > Math.hypot(m[3], m[7], m[11]);
  const x = m[columnMajor ? 8 : 2];
  const y = m[columnMajor ? 9 : 6];
  const z = m[10];
  if (Math.hypot(x, y, z) < .01 || z <= 0) return null;
  return { yaw: Math.atan2(x, z), pitch: Math.atan2(y, Math.hypot(x, z)) };
}

export function facePosition(points, ratio, matrix) {
  const leftEye = points[33];
  const rightEye = points[263];
  const chin = points[152];
  const leftCheek = points[234];
  const rightCheek = points[454];
  const nose = points[1];
  const eyeX = (leftEye.x + rightEye.x) / 2;
  const eyeY = (leftEye.y + rightEye.y) / 2;
  const eyeWidth = Math.max(.02, Math.hypot(rightEye.x - leftEye.x, (rightEye.y - leftEye.y) * ratio));
  const roll = Math.atan2((rightEye.y - leftEye.y) * ratio, rightEye.x - leftEye.x);
  const side = (rightCheek.x + leftCheek.x) / 2;
  const breadth = Math.max(.033, rightCheek.x - leftCheek.x);
  const faceVertical = Math.max(.033, chin.y - eyeY);
  return {
    x: eyeX,
    y: eyeY,
    width: eyeWidth,
    roll,
    yaw: (nose.x - side) / breadth,
    pitch: (nose.y - eyeY) / faceVertical,
    angles: cameraHeadAngles(matrix)
  };
}

export function isCartoonGroup(group) {
  return group === "cartoon" || group === "illustrated" || group === "custom";
}

export function facePose(position, base, shapes, group) {
  const values = Object.fromEntries((shapes ?? []).map(entry => [entry.categoryName, entry.score]));
  const score = name => values[name] ?? 0;
  const cartoon = isCartoonGroup(group);
  const gain = group === "fun" ? 1.24 : 1;
  const realJaw = score("jawOpen");
  const angles = position.angles && base.angles;
  const yaw = angles ? (base.angles.yaw - position.angles.yaw) * 1.21 : (base.yaw - position.yaw) * 3.8;
  const pitch = angles ? (position.angles.pitch - base.angles.pitch) * 1.12 : (base.pitch - position.pitch) * 2.95;
  const turnScale = angles ? (1 + .58 * (Math.cos(base.angles.yaw) - Math.cos(position.angles.yaw))) : 1;
  const gaze = cartoon ? 1.96 : 1.15;
  const pose = {
    ...neutralPose(),
    x: clamp((base.x - position.x) * .54, -.105, .105),
    y: clamp((position.y - base.y) * .64, -.095, .096),
    zoom: clamp((turnScale * position.width / base.width - 1) * .20, -.10, .12),
    roll: clamp((base.roll - position.roll) * 1.04, -.28, .28),
    yaw: .77 * Math.tanh(yaw / .77),
    pitch: .57 * Math.tanh(pitch / .57),
    jaw: positive((realJaw - .035) * 1.54 * gain),
    blinkL: positive((score("eyeBlinkLeft") - .15) * 1.66),
    blinkR: positive((score("eyeBlinkRight") - .15) * 1.66),
    smile: positive(((score("mouthSmileLeft") + score("mouthSmileRight")) * .5 - .12) * 1.34 * gain),
    round: positive((Math.max(score("mouthPucker"), score("mouthFunnel")) - .20) * 1.24),
    lookLX: clamp((score("eyeLookInLeft") - score("eyeLookOutLeft")) * gaze, -1, 1),
    lookRX: clamp((score("eyeLookOutRight") - score("eyeLookInRight")) * gaze, -1, 1),
    lookLY: clamp((score("eyeLookDownLeft") - score("eyeLookUpLeft")) * gaze, -1, 1),
    lookRY: clamp((score("eyeLookDownRight") - score("eyeLookUpRight")) * gaze, -1, 1),
    browL: clamp((score("browOuterUpLeft") * .66 + score("browInnerUp") * .67) * gain - score("browDownLeft") * .55, -.8, 1),
    browR: clamp((score("browOuterUpRight") * .66 + score("browInnerUp") * .67) * gain - score("browDownRight") * .55, -.8, 1)
  };
  if (!cartoon) return pose;

  pose.jaw = positive((realJaw - .035) * 3.05) * (1 - score("mouthClose") * .46);
  pose.blinkL = positive((score("eyeBlinkLeft") - .08) * 1.76);
  pose.blinkR = positive((score("eyeBlinkRight") - .08) * 1.76);
  pose.wideL = positive((score("eyeWideLeft") - .045) * 2.85);
  pose.wideR = positive((score("eyeWideRight") - .045) * 2.85);
  pose.squintL = positive((score("eyeSquintLeft") - .14) * 1.62);
  pose.squintR = positive((score("eyeSquintRight") - .14) * 1.62);
  pose.browCenter = positive((score("browInnerUp") - .075) * 2.15);
  pose.browL = clamp(score("browOuterUpLeft") * 1.94 + pose.browCenter * .37 - score("browDownLeft") * 1.52, -1, 1);
  pose.browR = clamp(score("browOuterUpRight") * 1.94 + pose.browCenter * .37 - score("browDownRight") * 1.52, -1, 1);
  pose.smileL = positive((score("mouthSmileLeft") - .10) * 2.05);
  pose.smileR = positive((score("mouthSmileRight") - .10) * 2.05);
  pose.smile = (pose.smileL + pose.smileR) * .5;
  pose.frownL = positive((score("mouthFrownLeft") - .045) * 2);
  pose.frownR = positive((score("mouthFrownRight") - .045) * 2);
  pose.round = positive((Math.max(score("mouthPucker"), score("mouthFunnel")) - .10) * 2.1);
  pose.press = positive((score("mouthPressLeft") + score("mouthPressRight")) * .76);
  pose.stretch = positive(Math.max(score("mouthStretchLeft"), score("mouthStretchRight")) * 1.8);
  return pose;
}

export function previewPose(elapsed, cartoon) {
  const seconds = elapsed / 1000;
  const beat = seconds % 5.1;
  const blink = Math.max(0, 1 - Math.abs(beat - 1.04) * 7.9, 1 - Math.abs(beat - 4.45) * 9);
  const talk = Math.max(0, Math.sin(seconds * 8.2)) * (.51 + Math.sin(seconds * 2) * .21);
  const pose = {
    ...neutralPose(),
    x: Math.sin(seconds * 1.25) * .034, y: Math.sin(seconds * 2.0) * .014,
    roll: Math.sin(seconds * 1.42) * .085, yaw: Math.sin(seconds * .98) * .46,
    pitch: Math.sin(seconds * 1.7) * .32, zoom: Math.sin(seconds * 1.12) * .027,
    jaw: talk, blinkL: blink, blinkR: blink, smile: .37 + Math.sin(seconds * 1.21) * .19,
    round: Math.max(0, Math.sin(seconds * 4.5) * .22),
    browL: Math.max(0, Math.sin(seconds * 1.84) * .6), browR: Math.max(0, Math.sin(seconds * 1.84 - .2) * .61)
  };
  if (!cartoon) return pose;
  const surprise = Math.max(0, 1 - Math.abs(beat - 2.65) * 1.45);
  const wink = Math.max(0, 1 - Math.abs(beat - 3.72) * 8);
  pose.blinkL = Math.max(blink, wink);
  pose.browL = Math.max(pose.browL, surprise, wink * .56);
  pose.browR = Math.max(pose.browR, surprise * .88);
  pose.browCenter = surprise * .74;
  pose.wideL = pose.wideR = surprise;
  pose.lookLX = pose.lookRX = Math.sin(seconds * 1.48) * .61;
  pose.lookLY = pose.lookRY = Math.sin(seconds * 2.01) * .31;
  pose.smileL = Math.min(1, pose.smile * 1.45 + wink * .32);
  pose.smileR = pose.smile * .92;
  pose.round = Math.max(pose.round, surprise * .90);
  pose.jaw = Math.max(talk * .91, surprise * .82);
  return pose;
}

const expressionComponents = [
  "jaw", "smile", "round", "browL", "browR", "browCenter", "lookLX", "lookRX",
  "lookLY", "lookRY", "wideL", "wideR", "squintL", "squintR", "smileL", "smileR",
  "frownL", "frownR", "press", "stretch"
];

export function tuneExpressions(pose, strength) {
  if (strength === 1) return pose;
  const adjusted = { ...pose };
  for (const key of expressionComponents) adjusted[key] = clamp(pose[key] * strength, -1, 1);
  return adjusted;
}

export function softenPose(pose, target, elapsed, cartoon, smoothing = 1) {
  let changed = false;
  for (const key of Object.keys(pose)) {
    let duration = 77;
    if (key.startsWith("blink")) duration = target[key] > pose[key] ? 22 : 34;
    else if (key === "jaw" || key === "round") duration = 36;
    else if (key === "smile" || key.startsWith("brow")) duration = 58;
    if (cartoon) {
      if (key.startsWith("blink")) duration = target[key] > pose[key] ? 11 : 23;
      else if (key === "jaw" || key === "round" || key.startsWith("look")) duration = 21;
      else if (key === "roll" || key === "x" || key === "y") duration = 62;
      else duration = 38;
    }
    const distance = target[key] - pose[key];
    if (Math.abs(distance) < .00035) {
      if (distance !== 0) changed = true;
      pose[key] = target[key];
    } else {
      pose[key] += distance * (1 - Math.exp(-elapsed / (duration * smoothing)));
      changed = true;
    }
  }
  return changed;
}


const shoulderLandmarks = [11, 12];

export function shoulderPosition(points, ratio) {
  if (!points?.length || shoulderLandmarks.some(i => (points[i]?.visibility ?? 0) < .53)) return null;
  const [left, right] = shoulderLandmarks.map(i => points[i]);
  const scale = Math.max(.115, Math.hypot(right.x - left.x, (right.y - left.y) * ratio));
  return {
    x: (left.x + right.x) / 2, y: (left.y + right.y) / 2,
    tilt: (left.y - right.y) * ratio / scale, scale,
  };
}
