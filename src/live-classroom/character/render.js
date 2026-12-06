// Original Roleplay Camera portrait, expression and proportioned limb animation.
import { assetBase, gestureArtwork } from './catalog.js';
import { clamp, positive, isCartoonGroup } from './motion.js';
import { loadImage } from './images.js';

const cartoonLayer = document.createElement("canvas");
cartoonLayer.width = cartoonLayer.height = 288;
const cartoonContext = cartoonLayer.getContext("2d");

function paintOval(ctx, x, y, width, height, fill, angle = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, width, height, angle, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function paintCurve(ctx, x, y, controlX, controlY, endX, endY, color, width) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(controlX, controlY, endX, endY);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.stroke();
}

function softShade(ctx, x, y, width, height, color, opacity) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(width, height);
  ctx.globalAlpha = opacity;
  const gradient = ctx.createRadialGradient(0, 0, .03, 0, 0, 1);
  gradient.addColorStop(0, color);
  gradient.addColorStop(1, color + "00");
  ctx.fillStyle = gradient;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}

function cartoonSkin(ctx, art, pose) {
  softShade(ctx, .432, .182, .355, .168, art.highlight, .21);
  softShade(ctx, .518, .912, .234, .065, art.detail, .22);
  for (const side of [-1, 1]) {
    const smile = side < 0 ? pose.smileL : pose.smileR;
    const x = .5 + side * .316;
    const y = art.eyeLine + .200 - smile * .042;
    const warmth = side < 0 ? .27 : .21;
    softShade(ctx, x, y, .157, .116, art.cheek, warmth + smile * .12);
    softShade(ctx, x - side * .037, y - .068, .122, .051, art.highlight, .33);
  }
}

function cartoonEye(ctx, x, side, art, pose) {
  const left = side < 0;
  const blink = left ? pose.blinkL : pose.blinkR;
  const wide = left ? pose.wideL : pose.wideR;
  const squint = left ? pose.squintL : pose.squintR;
  const gazeX = left ? pose.lookLX : pose.lookRX;
  const gazeY = left ? pose.lookLY : pose.lookRY;
  const w = art.eyeWidth;
  const size = art.eyeHeight * (1 + wide * .79 - squint * .40);
  const open = (1 - blink) * size;
  ctx.save();
  ctx.translate(x, art.eyeLine + side * art.eyeAsymmetry + blink * size * .23);
  ctx.rotate(-side * art.eyeTilt);
  ctx.lineCap = "round";

  const upper = new Path2D();
  upper.moveTo(-w, .004);
  if (blink > .89) {
    upper.quadraticCurveTo(0, size * .33, w, .001);
    ctx.strokeStyle = art.ink;
    ctx.lineWidth = .014 + art.lash * .005;
    ctx.stroke(upper);
    paintCurve(ctx, -w * .68, -.022, 0, -.038, w * .67, -.022, art.detail + "80", .008);
    ctx.restore();
    return;
  }

  const lower = new Path2D();
  lower.moveTo(w, .001);
  lower.bezierCurveTo(w * .51, open * .69, -w * .37, open * .85, -w, .004);
  upper.bezierCurveTo(-w * .61, -open * 1.14, w * .43, -open * 1.46, w, .001);
  const opening = new Path2D(upper);
  opening.bezierCurveTo(w * .51, open * .69, -w * .37, open * .85, -w, .004);
  opening.closePath();

  const white = ctx.createLinearGradient(0, -open, 0, open * .76);
  white.addColorStop(0, "#bb9e92");
  white.addColorStop(.39, "#f4dfce");
  white.addColorStop(1, "#fff4e5");
  ctx.fillStyle = white;
  ctx.fill(opening);
  ctx.save();
  ctx.clip(opening);

  const irisX = gazeX * w * .46;
  const irisY = -.009 + gazeY * art.eyeHeight * .63;
  const rX = w * .427;
  const rY = art.eyeHeight * .922;
  const iris = ctx.createLinearGradient(0, irisY - rY, 0, irisY + rY);
  iris.addColorStop(0, art.ink);
  iris.addColorStop(.56, art.iris);
  iris.addColorStop(1, art.irisLight);
  paintOval(ctx, irisX, irisY, rX, rY, art.ink + "e6");
  paintOval(ctx, irisX, irisY, rX * .877, rY * .881, iris);
  paintOval(ctx, irisX, irisY - rY * .06, rX * .548, rY * .59, "#231b23");
  paintOval(ctx, irisX - rX * .29, irisY - rY * .36, rX * .245, rY * .225, "#fff7eccc");
  paintOval(ctx, irisX + rX * .38, irisY + rY * .31, rX * .100, rY * .103, "#fff0dca3");
  ctx.restore();

  ctx.strokeStyle = art.detail + "df";
  ctx.lineWidth = .0095;
  ctx.stroke(lower);
  ctx.strokeStyle = art.ink;
  ctx.lineWidth = .014 + art.lash * .006;
  ctx.stroke(upper);
  paintCurve(ctx, -w * .63, -open * .60 - .020, 0, -open * 1.32 - .023,
    w * .65, -open * .62 - .019, art.detail + "99", .0075 + art.crease * .0025);
  if (art.lash > .54) {
    const corner = side * w;
    paintCurve(ctx, corner * .83, -.016, corner + side * .011, -.017,
      corner + side * .027, -.029, art.ink + "e6", .010);
  }
  if (art.lines > .4) {
    paintCurve(ctx, -w * .48, open * .58 + .021, 0, open * .83 + .034,
      w * .53, open * .57 + .020, art.detail + "73", .008);
  }
  ctx.restore();
}

function cartoonBrow(ctx, x, side, art, lift, centerLift) {
  const near = x - side * .112;
  const far = x + side * .133;
  const nearY = art.browLine - lift * .073 - centerLift * .058;
  const farY = art.browLine + art.browSlant - lift * .112;
  const peak = x + side * .034;
  const arch = art.browArch + Math.max(0, lift) * .032;
  const thickness = art.browThickness + Math.max(0, -lift) * .007;
  const curveY = Math.min(nearY, farY) - arch;
  const brow = new Path2D();
  brow.moveTo(near, nearY);
  brow.bezierCurveTo(near + side * .060, nearY - arch * .32, peak, curveY, far, farY);
  brow.bezierCurveTo(far - side * .072, farY - arch * .51 + thickness * .42,
    near + side * .060, nearY + thickness * .3, near + side * .008, nearY + thickness);
  brow.quadraticCurveTo(near - side * .014, nearY + thickness * .82, near, nearY);
  const browTone = ctx.createLinearGradient(0, curveY, 0, Math.max(nearY, farY) + thickness);
  browTone.addColorStop(0, art.browLight);
  browTone.addColorStop(1, art.brow);
  ctx.fillStyle = browTone;
  ctx.fill(brow);
  paintCurve(ctx, near + side * .027, nearY + .009, peak, curveY + thickness * .59,
    far - side * .029, farY - arch * .08, art.browLight + "66", .007);
}

function cartoonNose(ctx, art, pose) {
  const x = .5 + art.noseAsymmetry + pose.yaw * .032;
  const tip = art.noseTip;
  const width = art.noseWidth;
  const bridge = art.eyeLine + .097;
  const slant = x - width * .34;

  softShade(ctx, x - width * .05, tip - .084, width * .78, .133, art.highlight, .32);
  softShade(ctx, x + width * .60, tip - .035, width * .68, .081, art.detail, .27);
  softShade(ctx, x, tip + .013, width * 1.12, .038, art.detail, .36);
  paintCurve(ctx, slant, bridge, slant - width * .11, tip - .084,
    x - width * .58, tip - .036, art.detail + "91", .0095);
  paintCurve(ctx, x - width, tip - .011, x - width * .82, tip + .017,
    x - width * .32, tip + .010, art.detail + "c9", .011);
  paintCurve(ctx, x + width * .33, tip + .009, x + width * .91, tip + .015,
    x + width, tip - .014, art.detail + "c9", .011);
  paintCurve(ctx, x - width * .22, tip + .020, x, tip + .027,
    x + width * .24, tip + .019, art.detail + "70", .008);
  paintOval(ctx, x - width * .114, tip - .032, width * .291, .012, art.highlight + "8c", -.12);
  paintCurve(ctx, x, tip + .046, x - .006, art.mouthLine - .068,
    x + .005, art.mouthLine - .054, art.detail + "62", .0075);
}

const freckles = [
  [.196, .507, .009], [.239, .482, .006], [.279, .517, .007], [.319, .493, .006],
  [.674, .500, .006], [.718, .516, .009], [.767, .489, .007], [.811, .518, .009],
  [.425, .512, .005], [.462, .503, .006], [.546, .511, .005]
];

function cartoonMarks(ctx, art, pose) {
  if (art.freckles) {
    for (const [x, y, size] of freckles) paintOval(ctx, x, y, size, size * .78, art.detail + "a1");
  }
  if (art.beautyMark) {
    paintOval(ctx, art.beautyMark[0], art.beautyMark[1], .012, .010, art.detail + "d9");
  }
  if (art.lines > .58) {
    const intensity = pose.browCenter * .22 + .42;
    ctx.save();
    ctx.globalAlpha = intensity;
    paintCurve(ctx, .311, art.browLine - .111, .482, art.browLine - .140,
      .650, art.browLine - .113, art.detail, .0076);
    ctx.restore();
  }
}

function cartoonMustache(ctx, art, pose) {
  ctx.save();
  ctx.translate(.5 + pose.yaw * .016, art.mouthLine - .080);
  const width = .158 + pose.smile * .032;
  const mustache = new Path2D();
  mustache.moveTo(0, -.018);
  mustache.bezierCurveTo(width * .53, -.058, width * .88, -.034, width, .026);
  mustache.bezierCurveTo(width * .58, .004, width * .36, .040, 0, .020);
  mustache.bezierCurveTo(-width * .36, .040, -width * .58, .004, -width, .026);
  mustache.bezierCurveTo(-width * .88, -.034, -width * .53, -.058, 0, -.018);
  mustache.closePath();
  ctx.fillStyle = art.brow;
  ctx.fill(mustache);
  paintCurve(ctx, -width * .79, .009, -width * .40, -.031,
    -width * .17, -.014, art.browLight + "ad", .008);
  paintCurve(ctx, width * .18, -.015, width * .48, -.029,
    width * .78, .006, art.browLight + "ad", .008);
  ctx.restore();
}

function cartoonMouth(ctx, art, pose) {
  const x = .5 + pose.yaw * .016;
  const y = art.mouthLine + pose.press * .010;
  const width = art.mouthWidth + pose.smile * .069 + pose.stretch * .048 - pose.round * .075;
  const left = x - width;
  const right = x + width;
  const leftY = y - art.restSmile - pose.smileL * .080 + pose.frownL * .064;
  const rightY = y - art.restSmile - pose.smileR * .080 + pose.frownR * .064;
  const open = pose.jaw * .214 * (1 - pose.press * .49) + pose.smile * .068 + pose.round * .034;
  const upper = y - open * (.32 + pose.round * .113);
  const lower = Math.min(.931, y + open * .78);
  const outerRim = art.lipFullness + pose.round * .010;

  const lipColor = ctx.createLinearGradient(0, upper - outerRim, 0, lower + outerRim);
  lipColor.addColorStop(0, art.lip + "c5");
  lipColor.addColorStop(.53, art.lip);
  lipColor.addColorStop(1, art.lip + "dc");
  const outerLip = new Path2D();
  outerLip.moveTo(left, leftY);
  outerLip.bezierCurveTo(x - width * .48, upper - outerRim * 1.38, x - width * .19, upper - outerRim * 1.41, x, upper - outerRim * .74);
  outerLip.bezierCurveTo(x + width * .19, upper - outerRim * 1.41, x + width * .47, upper - outerRim * 1.31, right, rightY);
  outerLip.bezierCurveTo(x + width * .53, lower + outerRim * 1.32, x - width * .52, lower + outerRim * 1.31, left, leftY);
  outerLip.closePath();
  ctx.fillStyle = lipColor;
  ctx.fill(outerLip);

  const opening = new Path2D();
  opening.moveTo(left, leftY);
  opening.bezierCurveTo(x - width * .53, upper, x + width * .50, upper, right, rightY);
  if (open >= .025) {
    opening.bezierCurveTo(x + width * .57, lower, x - width * .53, lower, left, leftY);
    opening.closePath();
    const cavity = ctx.createLinearGradient(0, upper, 0, lower);
    cavity.addColorStop(0, "#2f1825");
    cavity.addColorStop(1, art.mouth);
    ctx.fillStyle = cavity;
    ctx.fill(opening);
    ctx.save();
    ctx.clip(opening);
    if (pose.jaw > .23) {
      paintOval(ctx, x + width * .083, lower - open * .135, width * .58,
        open * .239, art.tongue, -.06);
    }
    if (pose.round < .68 && (pose.smile > .25 || pose.jaw > .14)) {
      const teeth = ctx.createLinearGradient(0, upper, 0, upper + open * .61);
      teeth.addColorStop(0, "#c3a89f");
      teeth.addColorStop(.58, "#f8e5d4");
      teeth.addColorStop(1, "#fff0df");
      ctx.beginPath();
      ctx.moveTo(left, upper - .027);
      ctx.lineTo(right, upper - .027);
      ctx.lineTo(right - width * .102, rightY + .013);
      ctx.quadraticCurveTo(x, upper + open * .64, left + width * .10, leftY + .013);
      ctx.closePath();
      ctx.fillStyle = teeth;
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.strokeStyle = art.ink + "df";
  ctx.lineWidth = open >= .025 ? .0105 : .012;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.stroke(opening);
  const lipHighlightY = (leftY + rightY) * .125 + lower * .75 + outerRim * .53;
  ctx.save();
  ctx.clip(outerLip);
  paintCurve(ctx, x - width * .319, lipHighlightY - .005,
    x, lipHighlightY + .004, x + width * .29, lipHighlightY - .004,
    art.highlight + "7a", .0074);
  ctx.restore();

  for (const side of [-1, 1]) {
    const smile = side < 0 ? pose.smileL : pose.smileR;
    const crease = art.lines * .035 + smile * .038;
    if (crease < .014) continue;
    const corner = side < 0 ? left : right;
    const cornerY = side < 0 ? leftY : rightY;
    paintCurve(ctx, corner + side * .018, cornerY - crease * .48,
      corner + side * .033, cornerY, corner + side * .013, cornerY + crease * .65,
      art.detail + "93", .0073);
  }
}

function paintCartoon(character, pose) {
  const art = character.cartoon;
  const ctx = cartoonContext;
  ctx.setTransform(cartoonLayer.width, 0, 0, cartoonLayer.height, 0, 0);
  ctx.clearRect(0, 0, 1, 1);
  const left = .5 - art.eyeSpread;
  const right = .5 + art.eyeSpread;
  cartoonSkin(ctx, art, pose);
  cartoonNose(ctx, art, pose);
  cartoonMarks(ctx, art, pose);
  cartoonBrow(ctx, left, -1, art, pose.browL, pose.browCenter);
  cartoonBrow(ctx, right, 1, art, pose.browR, pose.browCenter);
  cartoonEye(ctx, left, -1, art, pose);
  cartoonEye(ctx, right, 1, art, pose);
  if (art.mustache) cartoonMustache(ctx, art, pose);
  cartoonMouth(ctx, art, pose);
  return cartoonLayer;
}

function drawCartoonLayer(ctx, character, features, x, y, w, h) {
  const [left, top, width, height] = character.cartoon.rect;
  ctx.drawImage(features, x + left * w, y + top * h, width * w, height * h);
}

const VERTEX_SHADER = `
attribute vec2 a_uv;
uniform vec2 u_resolution;
uniform vec4 u_rect;
uniform vec4 u_head;
uniform float u_head_top;
uniform vec4 u_rotation;
uniform vec2 u_lean;
uniform vec3 u_shoulders;
varying vec2 v_uv;

void main() {
  vec2 size = u_rect.zw;
  vec2 local = a_uv * size;
  float faceHeight = max(.12, u_head.w - u_head_top);
  vec2 center = size * vec2(u_head.x, mix(u_head_top, u_head.w, .63));
  vec2 radius = size * vec2(u_head.z * .67, faceHeight * .46);
  vec2 offset = local - center;
  float dome = 1.0 - smoothstep(.08, 1.19, length(offset / radius));
  float weight = 1.0 - smoothstep(u_head.w - faceHeight * .065,
    min(1.0, u_head.w + faceHeight * .28), a_uv.y);
  float roll = u_rotation.x;
  float yaw = u_rotation.y;
  float pitch = u_rotation.z;
  vec2 drift = vec2(
    sin(yaw) * radius.x * (.19 + dome * .47) - offset.x * (1.0 - cos(yaw)) * .40,
    -sin(pitch) * radius.y * (.19 + dome * .34) - offset.y * (1.0 - cos(pitch)) * .37
  );
  vec2 pivot = size * vec2(u_head.x, u_head.w + faceHeight * .065);
  float s = sin(roll);
  float c = cos(roll);
  vec2 rotated = pivot + mat2(c, s, -s, c) * (local - pivot + drift);
  float torso = 1.0 - smoothstep(max(u_head.w, .49), .99, a_uv.y);
  vec2 body = vec2(u_shoulders.x * .18,
    u_shoulders.y * .24 + (a_uv.x - u_head.x) * u_shoulders.z * .39) * size;
  vec2 pos = body * torso + u_rect.xy + local + (rotated - local) * weight + u_lean * mix(.13, 1.0, weight);
  vec2 clip = (pos / u_resolution) * vec2(2.0, -2.0) + vec2(-1.0, 1.0);
  gl_Position = vec4(clip, 0.0, 1.0);
  v_uv = a_uv;
}
`;
const FRAGMENT_SHADER = `
precision mediump float;
uniform sampler2D u_photo;
uniform sampler2D u_features;
uniform vec4 u_feature_rect;
uniform bool u_is_cartoon;
uniform vec4 u_left_eye;
uniform vec4 u_right_eye;
uniform vec4 u_mouth;
uniform vec4 u_expression;
uniform vec4 u_shape;
uniform vec4 u_left_brow;
uniform vec4 u_right_brow;
uniform vec4 u_left_eye_motion;
uniform vec4 u_right_eye_motion;
uniform vec4 u_mouth_corners;
uniform float u_style;
uniform float u_chin;
varying vec2 v_uv;

float falloff(vec2 uv, vec2 center, vec2 range) {
  vec2 relative = (uv - center) / range;
  return 1.0 - smoothstep(0.0, 1.0, length(relative));
}

vec2 liftBrow(vec2 point, vec4 eye, float brow) {
  vec2 center = eye.xy - vec2(0.0, eye.w * 2.7);
  float amount = falloff(point, center, vec2(eye.z * 1.72, eye.w * 1.85));
  point.y += eye.w * .85 * brow * amount;
  return point;
}

vec2 closeEye(vec2 point, vec4 eye, float blink, float innerEdge) {
  float distance = abs(point.x - eye.x) / eye.z;
  float pinch = clamp(blink, 0.0, .982) * (1.0 - smoothstep(innerEdge, 1.24, distance));
  float height = eye.w * sqrt(max(.12, 1.0 - distance * distance));
  float upper = eye.y - height;
  float lower = eye.y + height * .75;
  float line = mix(upper, lower, .71);
  float destUpper = mix(upper, line, pinch);
  float destLower = mix(lower, line, pinch);
  float browSide = upper - eye.w * 1.15;
  float cheekSide = lower + eye.w * 1.4;
  if (point.y > browSide && point.y < cheekSide && pinch > .001) {
    if (point.y < destUpper) {
      point.y = mix(browSide, upper, (point.y - browSide) / (destUpper - browSide));
    } else if (point.y > destLower) {
      point.y = mix(lower, cheekSide, (point.y - destLower) / (cheekSide - destLower));
    } else {
      point.y = mix(upper, lower, (point.y - destUpper) / max(.00015, destLower - destUpper));
    }
  }
  return point;
}

vec2 movePaintedBrow(vec2 point, vec4 brow, vec4 eye, float lift) {
  float weight = 1.0 - smoothstep(.11, 1.0, abs(point.x - brow.x) / brow.z);
  float top = brow.y - brow.w * 1.34;
  float bottom = min(brow.y + brow.w * .85, eye.y - eye.w * 1.28);
  if (weight < .001 || point.y <= top || point.y >= bottom || abs(lift) < .001) return point;
  float travel = brow.w * (lift >= 0.0 ? .57 : .39) * lift * weight;
  float destination = clamp(brow.y - travel, top + .006, bottom - .006);
  if (point.y < destination) {
    point.y = mix(top, brow.y, (point.y - top) / (destination - top));
  } else {
    point.y = mix(brow.y, bottom, (point.y - destination) / (bottom - destination));
  }
  return point;
}

vec2 shiftGaze(vec2 point, vec4 eye, vec2 look, float blink) {
  float irisMask = falloff(point, eye.xy, eye.zw * vec2(1.08, 1.74));
  return point - eye.zw * vec2(.52, .64) * look * irisMask * (1.0 - blink);
}

vec2 movePaintedEye(vec2 point, vec4 eye, vec4 motion, float blink) {
  float opening = motion.z * .52 - motion.w * .39;
  float lidMask = falloff(point, eye.xy, eye.zw * vec2(1.18, 1.93));
  point.y -= (point.y - eye.y) * opening * lidMask * (1.0 - blink);
  point = closeEye(point, eye, blink, .92);
  return shiftGaze(point, eye, motion.xy, blink);
}

vec3 mouthInterior(float across, float vertical, float jaw) {
  vec3 color = mix(vec3(.16, .065, .063), vec3(.043, .016, .019), smoothstep(.04, .78, vertical));
  float inset = 1.0 - smoothstep(.65, .99, abs(across));
  float upperTeeth = smoothstep(.065, .155, vertical) * (1.0 - smoothstep(.29, .4, vertical));
  float toothFade = (.92 + .055 * cos(across * 15.0) + .025 * cos(across * 45.0)) * mix(.73, 1.0, vertical);
  vec3 enamel = vec3(.81, .74, .65) * toothFade;
  color = mix(color, enamel, upperTeeth * inset * smoothstep(.10, .57, jaw));
  float tongue = smoothstep(.48, .83, vertical) * (1.0 - smoothstep(.38, .83, abs(across)));
  color = mix(color, vec3(.38, .14, .17), tongue * smoothstep(.44, .85, jaw));
  if (u_style > 1.5 && u_style < 2.5) {
    color = mix(vec3(.08, .065, .04), vec3(.93, .70, .27), inset * (1.0 - abs(vertical - .51)));
  }
  return color;
}

void main() {
  if (u_is_cartoon) {
    vec4 base = texture2D(u_photo, v_uv);
    vec2 spot = (v_uv - u_feature_rect.xy) / u_feature_rect.zw;
    if (spot.x >= 0.0 && spot.x <= 1.0 && spot.y >= 0.0 && spot.y <= 1.0) {
      vec4 features = texture2D(u_features, spot);
      base.rgb = mix(base.rgb, features.rgb, features.a);
    }
    gl_FragColor = base;
    return;
  }
  vec2 q = v_uv;
  bool paintedFace = u_style > 2.5;
  if (paintedFace) {
    q = movePaintedBrow(q, u_left_brow, u_left_eye, u_shape.z);
    q = movePaintedBrow(q, u_right_brow, u_right_eye, u_shape.w);
    q = movePaintedEye(q, u_left_eye, u_left_eye_motion, u_expression.y);
    q = movePaintedEye(q, u_right_eye, u_right_eye_motion, u_expression.z);
  } else {
    q = liftBrow(q, u_left_eye, u_shape.z);
    q = liftBrow(q, u_right_eye, u_shape.w);
    q = closeEye(q, u_left_eye, u_expression.y, .66);
    q = closeEye(q, u_right_eye, u_expression.z, .66);
    q = shiftGaze(q, u_left_eye, u_left_eye_motion.xy, u_expression.y);
    q = shiftGaze(q, u_right_eye, u_right_eye_motion.xy, u_expression.z);
  }

  float jaw = u_expression.x;
  float smile = u_expression.w;
  float roundness = u_shape.x;
  float mouthRise = u_shape.y;
  float halfWidth = u_mouth.z;
  float amplitude = u_mouth.w;
  vec2 center = u_mouth.xy;
  float distance = (q.x - center.x) / halfWidth;
  float smileMask = falloff(q, center, vec2(halfWidth * 1.95, amplitude * 1.43));
  q.x -= (q.x - center.x) * (.31 * smile - .39 * roundness) * smileMask;
  float lift = .45 * smile;
  if (paintedFace) {
    vec2 corners = u_mouth_corners.xy - 1.39 * u_mouth_corners.zw;
    lift = .57 * mix(corners.x, corners.y, smoothstep(-.65, .65, distance));
  }
  q.y += amplitude * lift * min(1.0, abs(distance)) * smileMask;
  float across = (q.x - center.x) / halfWidth;
  float arch = pow(max(0.0, 1.0 - across * across), .83);
  float seam = center.y + mouthRise * across * across;
  float gap = jaw * amplitude * arch * mix(.72, 1.03, roundness);
  if (paintedFace) gap *= .85;
  float top = seam - gap * .29;
  float bottom = seam + gap * .71;
  float sourceY = q.y;
  float jawFalloff = falloff(q, center + vec2(0.0, amplitude * .53), vec2(halfWidth * 2.18, amplitude * 2.5));
  if (sourceY >= bottom) {
    q.y -= mix(gap * .71, jaw * amplitude * .34 * jawFalloff, smoothstep(0.0, amplitude * 1.12, sourceY - bottom));
  } else if (sourceY <= top) {
    q.y += gap * .29 * (1.0 - smoothstep(0.0, amplitude, top - sourceY));
  }
  vec4 sampleColor = texture2D(u_photo, clamp(q, vec2(.001), vec2(.999)));
  if (gap > .0013 && sourceY > top && sourceY < bottom && abs(across) < 1.0) {
    float vertical = (sourceY - top) / gap;
    float edge = smoothstep(0.0, .13, min(vertical, 1.0 - vertical));
    vec3 inside = mouthInterior(across, vertical, jaw);
    sampleColor.rgb = mix(sampleColor.rgb, inside, edge);
  }
  float side = min(v_uv.x, 1.0 - v_uv.x);
  float belowHead = smoothstep(u_chin - .015, u_chin + .19, v_uv.y);
  sampleColor.a *= mix(1.0, smoothstep(0.0, .076, side), belowHead);
  gl_FragColor = sampleColor;
}
`;

function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(log || "Could not compile the portrait renderer.");
  }
  return shader;
}

function makeTexture(gl, unit) {
  gl.activeTexture(unit);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
}

export function makePortraitRenderer(width, height) {
  const surface = document.createElement("canvas");
  surface.width = width;
  surface.height = height;
  let gl = null;
  try {
    gl = surface.getContext("webgl", {
      alpha: true, premultipliedAlpha: false, antialias: false,
      depth: false, stencil: false, preserveDrawingBuffer: true
    });
    if (!gl) return null;

    const program = gl.createProgram();
    const vertex = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
    const fragment = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);

    const columns = 42;
    const rows = 56;
    const points = [];
    const indices = [];
    for (let y = 0; y <= rows; y += 1) {
      for (let x = 0; x <= columns; x += 1) {
        points.push(x / columns, y / rows);
        if (x === columns || y === rows) continue;
        const i = y * (columns + 1) + x;
        indices.push(i, i + 1, i + columns + 1, i + 1, i + columns + 2, i + columns + 1);
      }
    }

    const pointBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, pointBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW);
    const uv = gl.getAttribLocation(program, "a_uv");
    gl.enableVertexAttribArray(uv);
    gl.vertexAttribPointer(uv, 2, gl.FLOAT, false, 0, 0);
    const indexBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);

    const locations = {};
    for (const name of ["resolution", "rect", "head", "head_top", "rotation", "lean", "shoulders", "photo", "left_eye", "right_eye",
      "mouth", "expression", "shape", "style", "chin", "features", "feature_rect", "is_cartoon",
      "left_brow", "right_brow", "left_eye_motion", "right_eye_motion", "mouth_corners"]) {
      locations[name] = gl.getUniformLocation(program, "u_" + name);
    }
    makeTexture(gl, gl.TEXTURE0);
    makeTexture(gl, gl.TEXTURE1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, cartoonLayer.width, cartoonLayer.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.uniform1i(locations.photo, 0);
    gl.uniform1i(locations.features, 1);
    gl.uniform2f(locations.resolution, width, height);
    gl.viewport(0, 0, width, height);
    gl.clearColor(0, 0, 0, 0);

    let loadedPortrait = null;
    return {
      surface,
      close() { gl.getExtension("WEBGL_lose_context")?.loseContext(); },
      draw(character, pose, rect, features) {
        if (gl.isContextLost()) return false;
        if (loadedPortrait !== character.image) {
          gl.activeTexture(gl.TEXTURE0);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, character.image);
          loadedPortrait = character.image;
        }
        gl.uniform1i(locations.is_cartoon, Number(Boolean(features)));
        if (features) {
          gl.activeTexture(gl.TEXTURE1);
          gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, features);
          gl.uniform4fv(locations.feature_rect, character.cartoon.rect);
        }
        const rig = character.rig;
        gl.uniform4f(locations.rect, rect.x, rect.y, rect.w, rect.h);
        gl.uniform4fv(locations.head, rig.head);
        gl.uniform1f(locations.head_top, rig.top);
        gl.uniform4fv(locations.left_eye, rig.eyes[0]);
        gl.uniform4fv(locations.right_eye, rig.eyes[1]);
        gl.uniform4fv(locations.mouth, rig.mouth);
        gl.uniform1f(locations.style, rig.style);
        gl.uniform1f(locations.chin, rig.head[3]);
        gl.uniform4f(locations.rotation, pose.roll, pose.yaw, pose.pitch, 0);
        gl.uniform2f(locations.lean, pose.x * width, pose.y * height);
        gl.uniform3f(locations.shoulders, pose.shoulderX, pose.shoulderY, pose.shoulderTilt);
        gl.uniform4f(locations.expression, pose.jaw, pose.blinkL, pose.blinkR, pose.smile);
        gl.uniform4f(locations.shape, pose.round, rig.mouthArch, pose.browL, pose.browR);
        gl.uniform4f(locations.left_eye_motion, pose.lookLX, pose.lookLY, pose.wideL, pose.squintL);
        gl.uniform4f(locations.right_eye_motion, pose.lookRX, pose.lookRY, pose.wideR, pose.squintR);
        gl.uniform4fv(locations.left_brow, rig.brows?.[0] ?? [0, 0, 1, 1]);
        gl.uniform4fv(locations.right_brow, rig.brows?.[1] ?? [0, 0, 1, 1]);
        gl.uniform4f(locations.mouth_corners, pose.smileL, pose.smileR, pose.frownL, pose.frownR);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
        return true;
      }
    };
  } catch (error) {
    console.warn("Portrait renderer unavailable.", error);
    return null;
  }
}

function portraitRect(character, scene, pose, width, height, framing) {
  const top = character.rig.top;
  const bottom = framing?.cropBottom ?? character.rig.bottom;
  const waistUp = character.group === "waist" || isCartoonGroup(character.group);
  const baseHeight = (height * (waistUp ? .94 : .997)) / (bottom - top);
  const scale = (framing?.scale ?? 1) * (1 + pose.zoom);
  const h = baseHeight * scale;
  const w = h * character.image.naturalWidth / character.image.naturalHeight;
  const bottomScreen = height * (waistUp ? 1.03 : 1.06);
  const centerFraction = framing?.center ?? (scene.key === "paris" ? .66 : .50);
  let center = width * centerFraction;
  center -= (character.rig.head[0] - .5) * w;
  let y = bottomScreen - h * bottom;
  if (framing?.scale > 1) y = Math.max(y, height * .055 - h * top);
  return { x: center - w * .5, y, w, h };
}

export function paintBackdrop(ctx, image, width, height, scene) {
  if (scene === 'green') {
    ctx.fillStyle = '#008846';
  } else {
    const gradient = ctx.createRadialGradient(width * .5, height * .32, 0, width * .5, height * .45, width * .64);
    gradient.addColorStop(0, scene === 'gold' ? '#6b502a' : '#233951');
    gradient.addColorStop(1, '#0a1524');
    ctx.fillStyle = gradient;
  }
  ctx.fillRect(0, 0, width, height);
  if (!image && scene !== 'green') {
    ctx.fillStyle = scene === 'gold' ? '#d9a747' : '#96703e';
    ctx.fillRect(0, height - 4, width, 4);
  }
  if (!image || !image.naturalWidth) return;
  const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
  const w = image.naturalWidth * scale;
  const h = image.naturalHeight * scale;
  ctx.drawImage(image, (width - w) / 2, (height - h) / 2, w, h);
  const shade = ctx.createLinearGradient(0, 0, 0, height);
  shade.addColorStop(0, "rgba(9, 19, 34, .05)");
  shade.addColorStop(1, "rgba(9, 19, 34, .22)");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, width, height);
}

function drawFallbackFeatures(ctx, character, pose, x, y, width, height) {
  const { rig, image } = character;
  const warp = ([cx, cy, rx, ry], squeeze) => {
    if (Math.abs(squeeze - 1) < .04) return;
    const left = cx - rx;
    const top = cy - ry;
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(x + cx * width, y + cy * height, rx * width, ry * height, 0, 0, Math.PI * 2);
    ctx.clip();
    const sample = image.naturalHeight * ry * 2;
    const center = (top + ry * (1 - squeeze)) * image.naturalHeight;
    ctx.drawImage(image, left * image.naturalWidth, Math.max(0, center), rx * 2 * image.naturalWidth,
      sample * squeeze, x + left * width, y + top * height, rx * 2 * width, ry * 2 * height);
    ctx.restore();
  };
  warp(rig.eyes[0], 1 + pose.blinkL * 1.65);
  warp(rig.eyes[1], 1 + pose.blinkR * 1.65);
  if (pose.jaw < .055) return;
  const [cx, cy, rx, ry] = rig.mouth;
  const opening = Math.max(.35, pose.jaw * ry * height * .63);
  const mouthX = x + cx * width;
  const mouthY = y + cy * height + opening * .30;
  paintOval(ctx, mouthX, mouthY, rx * width * (.62 - pose.round * .24), opening, '#38252b');
  if (opening > 3) paintOval(ctx, mouthX, mouthY + opening * .4, rx * width * .32, opening * .29, '#a86770');
}

function drawPortrait(ctx, renderer, character, scene, pose, width, height, framing) {
  if (!character.image) return;
  const rect = portraitRect(character, scene, pose, width, height, framing);
  const features = character.cartoon ? paintCartoon(character, pose) : null;
  if (renderer?.draw(character, pose, rect, features)) {
    ctx.drawImage(renderer.surface, 0, 0);
    return;
  }
  const pivotX = rect.x + character.rig.head[0] * rect.w;
  const pivotY = rect.y + character.rig.head[1] * rect.h;
  ctx.save();
  ctx.translate(pivotX + pose.x * width, pivotY + pose.y * height);
  ctx.rotate(pose.roll * .6);
  ctx.drawImage(character.image, rect.x - pivotX, rect.y - pivotY, rect.w, rect.h);
  if (features) drawCartoonLayer(ctx, character, features, rect.x - pivotX, rect.y - pivotY, rect.w, rect.h);
  else drawFallbackFeatures(ctx, character, pose, rect.x - pivotX, rect.y - pivotY, rect.w, rect.h);
  ctx.restore();
}


function limbColor(rgb, gain, offset = 0) {
  return "rgb(" + rgb.map(value => Math.round(clamp(value * gain + offset, 0, 255))).join(",") + ")";
}

const handArtwork = new Map();
const tintedHands = new Map();
const fabricTextures = new WeakMap();

function wristWidth(pixels, anchor) {
  const row = Math.round(anchor[1] * (pixels.height - 1));
  let left = pixels.width;
  let right = -1;
  for (let x = 0; x < pixels.width; x += 1) {
    if (pixels.data[(row * pixels.width + x) * 4 + 3] < 155) continue;
    left = Math.min(left, x);
    right = x;
  }
  return right >= left ? (right - left + 1) / pixels.width : .31;
}

export async function prepareGestureArtwork() {
  const atlas = gestureArtwork;
  await Promise.all(Object.entries(atlas).map(async ([key, asset]) => {
    if (handArtwork.has(key)) return;
    const image = await loadImage(assetBase + asset.src);
    const canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = image.height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(image, 0, 0);
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
    handArtwork.set(key, { pixels, wrist: asset.wrist, wristWidth: wristWidth(pixels, asset.wrist) });
  }));
}

function tintHand(key, skin) {
  const asset = handArtwork.get(key);
  if (!asset) return null;
  const cacheKey = key + ":" + skin.join(",");
  if (tintedHands.has(cacheKey)) return tintedHands.get(cacheKey);
  const { width, height, data } = asset.pixels;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  const image = ctx.createImageData(width, height);
  for (let i = 0; i < data.length; i += 4) {
    if (!data[i + 3]) continue;
    const light = (.213 * data[i] + .715 * data[i + 1] + .072 * data[i + 2] - 174) / 144;
    for (let channel = 0; channel < 3; channel += 1) {
      const tone = skin[channel];
      image.data[i + channel] = tone + light * (light < 0 ? tone * 1.08 : 39 + (255 - tone) * .52);
    }
    image.data[i + 3] = data[i + 3];
  }
  ctx.putImageData(image, 0, 0);
  const result = { canvas, wrist: asset.wrist, wristWidth: asset.wristWidth };
  tintedHands.set(cacheKey, result);
  return result;
}

function fabricPattern(ctx, character, side) {
  let textures = fabricTextures.get(character);
  if (!textures) {
    textures = [];
    fabricTextures.set(character, textures);
  }
  if (textures[side]) return textures[side];
  const point = character.limbs.fabric?.[side];
  if (!point || character.limbs.handStyle === "metal") return null;
  const tile = document.createElement("canvas");
  tile.width = tile.height = 48;
  const texture = tile.getContext("2d", { willReadFrequently: true });
  if (character.id === "bear") {
    texture.fillStyle = "rgba(255, 255, 247, .88)";
    for (const [x, y, rotation] of [[12, 13, .3], [36, 36, .65]]) {
      for (let petal = 0; petal < 4; petal += 1) {
        const direction = rotation + petal * Math.PI / 2;
        texture.beginPath();
        texture.ellipse(x + Math.cos(direction) * 4.1, y + Math.sin(direction) * 4.1,
          3.6, 2.3, direction, 0, Math.PI * 2);
        texture.fill();
      }
    }
    const pattern = ctx.createPattern(tile, "repeat");
    textures[side] = pattern;
    return pattern;
  }
  const { naturalWidth: w, naturalHeight: h } = character.image;
  texture.drawImage(character.image, w * (point[0] - .029), h * (point[1] - .030), w * .058, h * .060, 0, 0, 48, 48);
  const original = texture.getImageData(0, 0, 48, 48);
  texture.filter = "blur(2px)";
  texture.drawImage(tile, 0, 0);
  const blurred = texture.getImageData(0, 0, 48, 48);
  for (let i = 0; i < original.data.length; i += 4) {
    const data = original.data;
    const detail = ((data[i] - blurred.data[i]) + 2 * (data[i + 1] - blurred.data[i + 1]) +
      data[i + 2] - blurred.data[i + 2]) * .25;
    const opacity = data[i + 3] / 255;
    data[i] = data[i + 1] = data[i + 2] = detail > 0 ? 247 : 6;
    data[i + 3] = Math.min(46, Math.abs(detail) * 3) * opacity;
  }
  texture.putImageData(original, 0, 0);
  const pattern = ctx.createPattern(tile, "repeat");
  textures[side] = pattern;
  return pattern;
}

function blendPoint(a, b, t) {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

function unitVector(dx, dy) {
  const length = Math.hypot(dx, dy) || 1;
  return { x: dx / length, y: dy / length };
}

function solveArmJoints(start, goal, elbowHint, upper, lower) {
  const dx = goal.x - start.x;
  const dy = goal.y - start.y;
  const vector = Math.hypot(dx, dy) > .01 ? unitVector(dx, dy) : { x: 0, y: 1 };
  const normal = { x: -vector.y, y: vector.x };
  const distance = clamp(Math.hypot(dx, dy),
    Math.abs(upper - lower) + 3, (upper + lower) * .996);
  const hint = (elbowHint.x - start.x) * normal.x + (elbowHint.y - start.y) * normal.y;
  const bend = clamp(hint / (upper * .20), -1, 1);
  const along = (upper * upper - lower * lower + distance * distance) / (2 * distance);
  const reach = Math.sqrt(Math.max(0, upper * upper - along * along)) * bend;
  return {
    elbow: { x: start.x + vector.x * along + normal.x * reach, y: start.y + vector.y * along + normal.y * reach },
    wrist: { x: start.x + vector.x * distance, y: start.y + vector.y * distance },
  };
}

function bodySegments(arms, limbs, rect, pose, width, height, framing) {
  const span = (limbs.anchors[1][0] - limbs.anchors[0][0]) * rect.w;
  const fit = limbs.proportions;
  const upper = fit.upperArm * rect.h;
  const lower = fit.forearm * rect.h;
  const armReach = (upper + lower) * .92;
  const shoulderRadius = fit.shoulderRadius * rect.h;
  const elbowRadius = fit.elbowRadius * rect.h;
  const forearmRadius = fit.forearmRadius * rect.h;
  const lane = framing.lane ?? [0, width];
  return arms.map((arm, side) => {
    if (arm.amount < .033) return null;
    const [ax, ay] = limbs.anchors[side];
    const raise = positive((-arm.wy - .32) * 1.30) * shoulderRadius * .37;
    const start = { x: rect.x + rect.w * ax + pose.x * width * .13 + arm.sx * span * .42,
      y: rect.y + rect.h * ay + pose.y * height * .13 + arm.sy * span * .48 - raise };
    const handSize = fit.hand * rect.h;
    const hand = handArtForPose(limbs, arm, handSize);
    const cuffAllowance = limbs.shortSleeves ? 0 : shoulderRadius * .065;
    const wristRadius = hand.wristWidth / 2 + cuffAllowance;
    const reachLeft = handSize * (.40 + .60 * positive(-arm.hx));
    const reachRight = handSize * (.40 + .60 * positive(arm.hx));
    const goal = {
      x: clamp(start.x + arm.wx * armReach, lane[0] + reachLeft, lane[1] - reachRight),
      y: clamp(start.y + arm.wy * armReach, handSize * 1.03 + 7, height + handSize * .19)
    };
    // Keep the elbow angle consistent when the edge of the stage limits the wrist.
    const requestedReach = Math.hypot(arm.wx, arm.wy) * armReach;
    const availableReach = Math.hypot(goal.x - start.x, goal.y - start.y);
    const projection = clamp(availableReach / Math.max(requestedReach, .01), .70, 1);
    const elbowHint = { x: start.x + arm.ex * armReach * projection,
      y: start.y + arm.ey * armReach * projection };
    const { elbow, wrist } = solveArmJoints(start, goal, elbowHint, upper * projection, lower * projection);
    const acrossTorso = (wrist.x - start.x) * (side === 0 ? 1 : -1) > span * .12;
    const highPaw = limbs.handStyle !== "hand" && arm.wy < -.62;
    const inFront = acrossTorso || highPaw || (arm.depth > .36 && arm.wy > -.62);
    return { arm, start, elbow, wrist, span, handSize, hand, shoulderRadius, elbowRadius, forearmRadius, wristRadius, inFront };
  });
}

function sleeveRings(segment) {
  const { start, elbow, wrist, shoulderRadius, elbowRadius, forearmRadius, wristRadius } = segment;
  const before = blendPoint(start, elbow, .76);
  const after = blendPoint(elbow, wrist, .25);
  const centers = [];
  const add = (point, radius) => centers.push({ ...point, radius });
  for (let i = 0; i <= 5; i += 1) {
    const t = i / 5;
    add(blendPoint(start, before, t), shoulderRadius + (elbowRadius - shoulderRadius) * t +
      Math.sin(Math.PI * t) * shoulderRadius * .069);
  }
  for (let i = 1; i <= 7; i += 1) {
    const t = i / 7;
    add(blendPoint(blendPoint(before, elbow, t), blendPoint(elbow, after, t), t),
      elbowRadius + (forearmRadius - elbowRadius) * t - Math.sin(Math.PI * t) * elbowRadius * .054);
  }
  for (let i = 1; i <= 5; i += 1) {
    const t = i / 5;
    add(blendPoint(after, wrist, t), forearmRadius + (wristRadius - forearmRadius) * t +
      Math.sin(Math.PI * t) * forearmRadius * .066);
  }
  return centers.map((point, i) => {
    const a = centers[Math.max(0, i - 1)];
    const b = centers[Math.min(centers.length - 1, i + 1)];
    const tangent = unitVector(b.x - a.x, b.y - a.y);
    const left = { x: point.x - tangent.y * point.radius, y: point.y + tangent.x * point.radius };
    const right = { x: point.x + tangent.y * point.radius, y: point.y - tangent.x * point.radius };
    return { ...point, tangent, left, right };
  });
}

function armContour(rings) {
  const shape = new Path2D();
  const root = rings[0];
  const end = rings.at(-1);
  shape.moveTo(root.left.x, root.left.y);
  for (const ring of rings.slice(1)) shape.lineTo(ring.left.x, ring.left.y);
  shape.quadraticCurveTo(end.x + end.tangent.x * end.radius * .23,
    end.y + end.tangent.y * end.radius * .23, end.right.x, end.right.y);
  for (let i = rings.length - 2; i >= 0; i -= 1) shape.lineTo(rings[i].right.x, rings[i].right.y);
  shape.quadraticCurveTo(root.x - root.tangent.x * root.radius * .86,
    root.y - root.tangent.y * root.radius * .86, root.left.x, root.left.y);
  return shape;
}

function paintSleeve(ctx, rings, material, pattern, cuffs) {
  const shape = armContour(rings);
  const shadow = limbColor(material, .70, 3);
  const highlight = limbColor(material, 1.12, 7);
  const midTone = limbColor(material, 1.01, 3);
  const underside = limbColor(material, .64, 2);
  ctx.save();
  ctx.fillStyle = limbColor(material, .9);
  ctx.fill(shape);
  ctx.clip(shape);
  for (let i = 1; i < rings.length; i += 1) {
    const near = rings[i - 1];
    const far = rings[i];
    const light = clamp((far.tangent.y * .35 - far.tangent.x * .15), -.22, .28);
    const start = blendPoint(near.left, far.left, .50);
    const end = blendPoint(near.right, far.right, .50);
    if (Math.hypot(start.x - end.x, start.y - end.y) < .5) continue;
    const color = ctx.createLinearGradient(start.x, start.y, end.x, end.y);
    color.addColorStop(0, shadow);
    color.addColorStop(.39 + light, highlight);
    color.addColorStop(.74 + light * .50, midTone);
    color.addColorStop(1, underside);
    const pad = 1;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(near.left.x - near.tangent.x * pad, near.left.y - near.tangent.y * pad);
    ctx.lineTo(far.left.x + far.tangent.x * pad, far.left.y + far.tangent.y * pad);
    ctx.lineTo(far.right.x + far.tangent.x * pad, far.right.y + far.tangent.y * pad);
    ctx.lineTo(near.right.x - near.tangent.x * pad, near.right.y - near.tangent.y * pad);
    ctx.closePath();
    ctx.fill();
  }
  if (pattern) {
    ctx.fillStyle = pattern;
    ctx.fill(shape);
  }
  if (cuffs) {
    const edge = rings.at(-1);
    const fold = blendPoint(edge, rings.at(-2), .38);
    ctx.beginPath();
    ctx.moveTo(edge.left.x - edge.tangent.x * edge.radius * .19,
      edge.left.y - edge.tangent.y * edge.radius * .19);
    ctx.quadraticCurveTo(fold.x, fold.y, edge.right.x - edge.tangent.x * edge.radius * .19,
      edge.right.y - edge.tangent.y * edge.radius * .19);
    ctx.lineWidth = Math.max(1, edge.radius * .063);
    ctx.strokeStyle = limbColor(material, .68, 5);
    ctx.stroke();
  }
  ctx.restore();
}

function drawMascotHand(ctx, skin, style) {
  const shade = ctx.createLinearGradient(-.38, -.55, .41, .05);
  shade.addColorStop(0, limbColor(skin, 1.23, 12));
  shade.addColorStop(.53, limbColor(skin, 1.05, 5));
  shade.addColorStop(1, limbColor(skin, .72, 3));
  ctx.fillStyle = shade;
  ctx.beginPath();
  if (style === "metal") {
    ctx.roundRect(-.21, -.34, .42, .41, .09);
    ctx.fill();
    ctx.lineWidth = .124;
    ctx.strokeStyle = limbColor(skin, .88, 23);
    ctx.lineCap = "round";
    for (const direction of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(direction * .17, -.20);
      ctx.lineTo(direction * .31, -.45);
      ctx.lineTo(direction * .18, -.63);
      ctx.stroke();
    }
  } else if (style === "hoof") {
    ctx.roundRect(-.31, -.70, .62, .78, [.21, .21, .16, .16]);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, -.69);
    ctx.lineTo(-.018, -.47);
    ctx.lineWidth = .028;
    ctx.strokeStyle = limbColor(skin, .57);
    ctx.stroke();
  } else {
    ctx.roundRect(-.30, -.62, .60, .70, [.25, .25, .14, .14]);
    ctx.ellipse(.245, -.31, .134, .16, -.35, 0, 2 * Math.PI);
    ctx.fill();
    ctx.beginPath();
    ctx.fillStyle = limbColor(skin, .74, 13);
    ctx.ellipse(-.035, -.30, .15, .16, .04, 0, 2 * Math.PI);
    ctx.fill();
  }
}

function handArtForPose(limbs, arm, length) {
  if (limbs.handStyle !== "hand") {
    const wristFraction = limbs.handStyle === "metal" ? .37 : .34;
    return { wristWidth: length * wristFraction };
  }
  const back = arm.palm < -.25;
  const key = arm.spread < .52 ? (back ? "relaxed-edge" : "relaxed-palm") : (back ? "open-back" : "open-palm");
  const asset = tintHand(key, limbs.skin);
  if (!asset) return { wristWidth: length * .235 };
  const height = length / asset.wrist[1];
  const foreshorten = .84 + .16 * Math.abs(arm.palm);
  const width = height * asset.canvas.width / asset.canvas.height * limbs.proportions.palmWidth * foreshorten;
  return { asset, width, height, wristWidth: width * asset.wristWidth };
}

function drawGestureHand(ctx, segment, limbs, side) {
  const { elbow, wrist, handSize, hand, arm } = segment;
  const forearm = unitVector(wrist.x - elbow.x, wrist.y - elbow.y);
  const alignment = arm.hx * forearm.x + arm.hy * forearm.y;
  const freedom = alignment < -.37 ? .30 : .76;
  const x = forearm.x * (1 - freedom) + arm.hx * freedom;
  const y = forearm.y * (1 - freedom) + arm.hy * freedom;
  const flip = (side === 0 ? 1 : -1) * (arm.palm < -.26 ? -1 : 1);
  ctx.save();
  ctx.translate(wrist.x, wrist.y);
  ctx.rotate(Math.atan2(y, x) + Math.PI / 2);
  ctx.scale(flip, 1);
  if (hand.asset) {
    const { asset, width, height } = hand;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(asset.canvas, -width * asset.wrist[0], -height * asset.wrist[1], width, height);
  } else {
    ctx.scale(handSize, handSize);
    drawMascotHand(ctx, limbs.skin, limbs.handStyle);
  }
  ctx.restore();
}

function paintArm(ctx, character, segment, side, foreground = false) {
  const { limbs } = character;
  const rings = segment.rings;
  const material = limbs.sleeves[side];
  const pattern = fabricPattern(ctx, character, side);
  ctx.save();
  ctx.globalAlpha *= 1 - Math.pow(1 - segment.arm.amount, 2.7);
  drawGestureHand(ctx, segment, limbs, side);
  if (limbs.shortSleeves) {
    paintSleeve(ctx, foreground ? rings.slice(10) : rings, limbs.skin, null, false);
    if (!foreground) paintSleeve(ctx, rings.slice(0, 5), material, pattern, true);
  } else {
    paintSleeve(ctx, foreground ? rings.slice(9) : rings, material, pattern, true);
    if (limbs.handStyle === "metal") paintSleeve(ctx, rings.slice(-2), [189, 147, 61], null, true);
  }
  ctx.restore();
}

function clipRestingSleeves(ctx, segments, rect, width, height) {
  const crop = segments.map((segment, side) => {
    const outer = side === 0 ? rect.x - width * .09 : rect.x + rect.w + width * .09;
    if (!segment) return { x: outer, y: 0, bottom: outer, seam: outer, span: 0 };
    const { start, span, arm, shoulderRadius } = segment;
    const direction = side === 0 ? -1 : 1;
    const weight = positive(arm.amount * 1.34);
    const mix = offset => outer + (start.x + offset * direction * shoulderRadius - outer) * weight;
    return { x: outer, y: start.y, bottom: mix(-.57), seam: mix(.85), span };
  });
  const [left, right] = crop;
  ctx.beginPath();
  ctx.moveTo(-width, -height);
  ctx.lineTo(width * 2, -height);
  ctx.lineTo(right.x, right.y - right.span * .17);
  ctx.bezierCurveTo(right.seam + right.span * .10, right.y - right.span * .17,
    right.seam, right.y - right.span * .047, right.seam, right.y + right.span * .06);
  ctx.quadraticCurveTo(right.bottom, right.y + right.span * .24, right.bottom, right.y + right.span * .51);
  ctx.lineTo(right.bottom, height * 2);
  ctx.lineTo(left.bottom, height * 2);
  ctx.lineTo(left.bottom, left.y + left.span * .51);
  ctx.quadraticCurveTo(left.bottom, left.y + left.span * .24, left.seam, left.y + left.span * .06);
  ctx.bezierCurveTo(left.seam, left.y - left.span * .047, left.seam - left.span * .10,
    left.y - left.span * .17, left.x, left.y - left.span * .17);
  ctx.closePath();
  ctx.clip();
}

export function drawMotionPortrait(ctx, renderer, character, scene, pose, width, height, framing, arms) {
  if (!character.image) return;
  const limbs = character.limbs;
  const strength = arms ? Math.max(...arms.map(arm => arm.amount)) : 0;
  if (!limbs || strength < .033) {
    drawPortrait(ctx, renderer, character, scene, pose, width, height, framing);
    return;
  }
  if (limbs.gestureBottom) {
    const original = character.rig.bottom;
    const weight = positive((strength - .07) / .82);
    framing = { ...framing, cropBottom: original + (limbs.gestureBottom - original) * weight * weight * (3 - 2 * weight) };
  }
  const rect = portraitRect(character, scene, pose, width, height, framing);
  const segments = bodySegments(arms, limbs, rect, pose, width, height, framing);
  segments.forEach((segment, side) => {
    if (!segment) return;
    segment.rings = sleeveRings(segment);
    paintArm(ctx, character, segment, side);
  });
  ctx.save();
  clipRestingSleeves(ctx, segments, rect, width, height);
  drawPortrait(ctx, renderer, character, scene, pose, width, height, framing);
  ctx.restore();
  segments.forEach((segment, side) => {
    if (segment?.inFront) paintArm(ctx, character, segment, side, true);
  });
}
