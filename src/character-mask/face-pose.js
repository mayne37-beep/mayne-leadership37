const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const midpoint = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

export function facePose(result, width, height, measure = false) {
  const points = result.faceLandmarks?.[0];
  if (!points) return null;
  const point = index => ({ x: points[index].x * width, y: points[index].y * height });
  const leftEye = point(33);
  const rightEye = point(263);
  const upper = point(10);
  const chin = point(152);
  const left = point(234);
  const right = point(454);
  const center = midpoint(upper, chin);
  const faceHeight = distance(upper, chin);
  if (faceHeight < 12) return null;

  const roll = Math.atan2(rightEye.y - leftEye.y, rightEye.x - leftEye.x);
  const faceWidth = Math.max(distance(left, right), faceHeight * .43);
  const nose = point(1);
  const cheeks = midpoint(left, right);
  const yaw = ((nose.x - cheeks.x) * Math.cos(roll) + (nose.y - cheeks.y) * Math.sin(roll)) / faceWidth;
  const blend = Object.fromEntries((result.faceBlendshapes?.[0]?.categories ?? [])
    .map(({ categoryName, score }) => [categoryName, score]));
  const pose = {
    x: center.x, y: center.y, width: faceWidth, height: faceHeight, roll,
    yaw: clamp(yaw, -.24, .24) / .24,
    leftBlink: blend.eyeBlinkRight ?? 0, rightBlink: blend.eyeBlinkLeft ?? 0,
    brow: (blend.browInnerUp ?? 0) - Math.max(blend.browDownLeft ?? 0, blend.browDownRight ?? 0),
    mouth: blend.jawOpen ?? 0, smile: Math.max(blend.mouthSmileLeft ?? 0, blend.mouthSmileRight ?? 0),
  };
  if (measure) {
    const feature = (a, b) => {
      const position = midpoint(a, b);
      return [position.x / width, position.y / height, distance(a, b) / width];
    };
    pose.fit = {
      x: center.x / width, y: center.y / height, width: faceWidth / width, height: faceHeight / height,
      leftEye: feature(leftEye, point(133)), rightEye: feature(point(362), rightEye),
      mouth: feature(point(61), point(291)),
    };
  }
  return pose;
}
