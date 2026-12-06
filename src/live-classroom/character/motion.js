// Map browser landmarks to the original Roleplay Camera animation rig.
export const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
export const positive = value => clamp(value, 0, 1);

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
  return group === "cartoon" || group === "illustrated";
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


const armLandmarks = [[11, 13, 15, 17, 19], [12, 14, 16, 18, 20]];

export function restingArms() {
  return [-1, 1].map(side => ({
    ex: side * .20, ey: .51, wx: side * .25, wy: .96,
    hx: side * .08, hy: 1, spread: .38, palm: .60, depth: 0, amount: 0, sx: 0, sy: 0
  }));
}

const pointConfidence = point => point?.visibility ?? 0;

function armPointInView(point) {
  return point && point.x >= -.025 && point.x <= 1.025 && point.y >= -.025 && point.y <= 1.035;
}

export function shoulderPosition(points, ratio) {
  if (!points?.length || armLandmarks.some(([i]) => pointConfidence(points[i]) < .53)) return null;
  const [left, right] = armLandmarks.map(([i]) => points[i]);
  const scale = Math.max(.115, Math.hypot(right.x - left.x, (right.y - left.y) * ratio));
  return {
    x: (left.x + right.x) / 2, y: (left.y + right.y) / 2,
    tilt: (left.y - right.y) * ratio / scale, scale,
  };
}

export function readArms(points, ratio, hands = [], shoulderOffset = {}) {
  if (!points?.length || armLandmarks.some(([shoulder]) => pointConfidence(points[shoulder]) < .53)) return [null, null];
  const [left, right] = armLandmarks.map(([index]) => points[index]);
  const scale = Math.max(.115, Math.hypot(right.x - left.x, (right.y - left.y) * ratio));
  return armLandmarks.map(([shoulderIndex, elbowIndex, wristIndex, pinkyIndex, indexIndex], side) => {
    const shoulder = points[shoulderIndex];
    const elbow = points[elbowIndex];
    const hand = hands[side];
    const poseWrist = points[wristIndex];
    const wrist = hand?.length === 21 ? { ...hand[0], z: poseWrist.z, visibility: .95 } : poseWrist;
    const pinky = hand?.[20] ?? points[pinkyIndex];
    const finger = hand?.[8] ?? points[indexIndex];
    if (pointConfidence(wrist) < .50 || !armPointInView(wrist)) return null;
    const wx = clamp((shoulder.x - wrist.x) / scale, -1.13, 1.13);
    const wy = clamp((wrist.y - shoulder.y) * ratio / scale, -1.19, 1.24);
    const direction = side === 0 ? -1 : 1;
    const elbowSeen = pointConfidence(elbow) > .38 && armPointInView(elbow);
    const ex = elbowSeen ? clamp((shoulder.x - elbow.x) / scale, -.71, .71) : wx * .53 + direction * .22;
    const ey = elbowSeen ? clamp((elbow.y - shoulder.y) * ratio / scale, -.68, .77) : wy * .50 + .30;
    const fingersSeen = hand?.length === 21 || (pointConfidence(pinky) > .48 && pointConfidence(finger) > .48);
    let hx = fingersSeen ? wrist.x - (pinky.x + finger.x) / 2 : (wx - ex) * scale;
    let hy = fingersSeen ? ((pinky.y + finger.y) / 2 - wrist.y) * ratio : (wy - ey) * scale;
    const handLength = Math.hypot(hx, hy);
    if (handLength > .006) {
      hx /= handLength;
      hy /= handLength;
    } else {
      hx = 0;
      hy = wy < ey ? -1 : 1;
    }
    let spread = fingersSeen ?
      clamp(Math.hypot(pinky.x - finger.x, (pinky.y - finger.y) * ratio) / scale * 9.7, .18, 1) : .55;
    if (hand?.length === 21) {
      const distance = (a, b) => Math.hypot(a.x - b.x, (a.y - b.y) * ratio);
      const palmLength = Math.max(.012, distance(hand[9], wrist));
      // The tips of curled fingers sit close to the palm, even when the wrist is fully extended.
      const extension = [8, 12, 16, 20].reduce((sum, tip) => sum + distance(hand[tip], wrist), 0) / (4 * palmLength);
      spread = clamp((extension - .90) * 1.28, .18, 1);
    }
    const indexSide = fingersSeen ? ((pinky.x - finger.x) * -hy + (finger.y - pinky.y) * ratio * hx) / scale : 0;
    const palm = fingersSeen ? clamp(-direction * indexSide * 13, -1, 1) : .60;
    const depth = clamp(((shoulder.z ?? 0) - (wrist.z ?? 0)) / scale, -.9, .9);
    const extension = Math.max((.92 - wy) * 3.05, (Math.abs(wx) - .32) * 3.10);
    const confidence = positive((pointConfidence(wrist) - .47) * 4);
    return {
      ex, ey, wx, wy, hx, hy, spread, palm, depth,
      sx: shoulderOffset.x ?? 0, sy: (shoulderOffset.y ?? 0) - direction * (shoulderOffset.tilt ?? 0) * .5,
      amount: positive(extension) * confidence,
    };
  });
}

export function smoothArms(current, target, elapsed, smoothing) {
  let changed = false;
  const response = 1 - Math.exp(-elapsed / (73 * smoothing));
  current.forEach((arm, index) => {
    const next = target[index];
    if (arm.amount <= .003 && next.amount <= .003) {
      Object.assign(arm, next);
      return;
    }
    for (const key of Object.keys(arm)) {
      const difference = next[key] - arm[key];
      if (difference) changed = true;
      arm[key] = Math.abs(difference) < .0008 ? next[key] : arm[key] + difference * response;
    }
  });
  return changed;
}

export function previewArms(elapsed) {
  return [-1, 1].map((side, index) => {
    const wave = Math.sin(elapsed / 145) * .10;
    const pulse = positive((Math.sin(elapsed / 1050 - .76 + index * 2.79) + .25) * .91);
    const lift = pulse * pulse * (3 - 2 * pulse);
    return {
      ex: side * (.22 + lift * .23), ey: .52 - lift * .44,
      wx: side * (.26 + lift * (.12 + wave)), wy: .96 - lift * (index === 0 ? 1.70 : 1.31),
      hx: side * (.11 + wave * 2.4 * lift), hy: 1 - lift * 2,
      spread: .35 + lift * .54,
      palm: .76,
      depth: .16,
      amount: positive((lift - .07) * 1.7), sx: 0, sy: 0
    };
  });
}
