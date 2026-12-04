const styles = {
  morgan: {
    skin: '#dca27e', light: '#ffdcc1', shade: '#ad715d', hair: '#403034', sheen: '#78575c',
    ink: '#382d35', lips: '#8c4e50', accent: '#f4b764', backdrop: '#384268', glasses: true,
    back: 'M-60-30 Q-73-73-38-81 Q1-107 39-78 Q69-65 61-24 L54 26 Q58 49 48 61 L38 44 L-47 49 Q-68 36-61 8Z',
    fringe: 'M-57-13 Q-64-42-53-60 Q-39-95 0-84 Q51-92 60-46 L55-13 Q50-36 36-46 Q9-46-9-60 Q-30-34-50-36Z',
    part: 'M-48-44 Q-29-58-14-68 Q-3-54 23-48 Q-7-66-9-77 Q-32-72-48-44Z',
  },
  riley: {
    skin: '#a2674e', light: '#de9b72', shade: '#7c483a', hair: '#231d28', sheen: '#504051',
    ink: '#281d26', lips: '#733d44', accent: '#7dddc7', backdrop: '#175957',
    back: 'M-56 1 L-62-35 Q-70-47-58-58 Q-59-74-42-74 Q-35-88-21-83 Q-13-97 4-90 Q21-98 31-83 Q48-87 54-73 Q72-70 63-50 Q73-42 62-30 L58 12Z',
    fringe: 'M-58-9 L-59-45 Q-62-58-48-63 Q-54-77-37-74 Q-28-83-20-76 Q-8-88 5-79 Q18-89 29-75 Q45-84 50-67 Q63-69 63-52 L57-16 L48-34 L44-46 Q22-39 13-48 Q-1-40-12-48 Q-29-38-43-43 L-50-21Z',
    part: 'M-47-58 Q-44-74-30-66 Q-11-79 2-73 Q24-81 34-69 Q44-72 50-60 Q29-66 18-62 Q5-68-8-62 Q-25-65-47-58Z',
  },
  jordan: {
    skin: '#dbad91', light: '#fff0d4', shade: '#b17b66', hair: '#52362a', sheen: '#a46e4d',
    ink: '#422e28', lips: '#905553', accent: '#bfc8ff', backdrop: '#454574',
    back: 'M-59-17 L-62-44 Q-59-71-38-74 Q-19-94 9-82 Q40-93 58-66 Q68-47 59-20 L56 23 L49 27 L44 1 L-47 1 L-53 25Z',
    fringe: 'M-59-13 L-59-41 Q-56-69-32-73 Q-19-87 9-80 Q39-85 57-64 Q65-47 58-19 L48-40 Q12-33-23-56 Q-40-40-52-38Z',
    part: 'M-25-63 Q-7-80 26-72 Q40-72 48-59 Q18-72-5-59 Q11-56 25-49 Q-1-49-25-63Z',
  },
};

const head = 'M0-67 C32-67 53-50 54-20 C57 14 49 36 30 56 Q15 69 0 70 Q-16 69-31 56 C-49 36-57 14-54-20 C-53-50-32-67 0-67Z';
const paths = new Map();
const neutral = { roll: 0, yaw: 0, leftBlink: 0, rightBlink: 0, brow: 0, mouth: 0, smile: .18 };

function shape(ctx, path, color) {
  if (!paths.has(path)) paths.set(path, new Path2D(path));
  ctx.fillStyle = color;
  ctx.fill(paths.get(path));
}

function ellipse(ctx, x, y, width, height, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, width, height, 0, 0, Math.PI * 2);
  ctx.fill();
}

function eye(ctx, x, width, blink, brow, style) {
  const open = Math.max(1, 5.8 * (1 - blink));
  ellipse(ctx, x, -14, width + 1.4, open + 1.3, style.ink);
  if (open > 1.5) {
    ellipse(ctx, x, -14, width, open, '#fff4e9');
    ellipse(ctx, x, -14, Math.min(4.1, width), Math.min(open, 4.6), style.ink);
    ellipse(ctx, x - 1, -15, 1.2, 1.2, '#ffffff');
  }
  ctx.strokeStyle = style.hair;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - width, -26 - brow * 6);
  ctx.quadraticCurveTo(x, -31 - brow * 10, x + width, -26 - brow * 6);
  ctx.stroke();
}

function glasses(ctx, left, right, yaw) {
  ctx.strokeStyle = '#292638';
  ctx.fillStyle = '#f6f2ff25';
  ctx.lineWidth = 3;
  for (const [x, size] of [[left, 36 - yaw * 7], [right, 36 + yaw * 7]]) {
    ctx.beginPath();
    ctx.roundRect(x - size / 2, -25, size, 22, 7);
    ctx.fill();
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(left + (36 - yaw * 7) / 2, -16);
  ctx.quadraticCurveTo((left + right) / 2, -20, right - (36 + yaw * 7) / 2, -16);
  ctx.stroke();
}

function mouth(ctx, x, jaw, smile, style) {
  const open = Math.max(2, 2 + jaw * 23);
  const corner = 30 - smile * 6;
  ctx.beginPath();
  ctx.moveTo(x - 15, corner);
  ctx.quadraticCurveTo(x, 29 - jaw * 3, x + 15, corner);
  ctx.quadraticCurveTo(x, 33 + open, x - 15, corner);
  ctx.fillStyle = style.lips;
  ctx.fill();
  if (open < 5) return;
  ellipse(ctx, x, 31 + open * .16, 10, open * .29, '#462530');
  ellipse(ctx, x, 30, 8, 1.3, '#fff0df');
}

function portrait(ctx, pose, style) {
  const { x, y, width, height, roll, yaw } = pose;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(roll);
  ctx.scale(width / 101, height / 125);
  shape(ctx, style.back, style.hair);
  ellipse(ctx, -53, 1, 8, 14, style.shade);
  ellipse(ctx, 53, 1, 8, 14, style.shade);
  const skin = ctx.createLinearGradient(-30, -47, 40, 62);
  skin.addColorStop(0, style.light);
  skin.addColorStop(.58, style.skin);
  skin.addColorStop(1, style.shade);
  shape(ctx, head, skin);
  ellipse(ctx, -32 + yaw * 10, 9, 10, 4, '#cd66723c');
  ellipse(ctx, 32 + yaw * 10, 9, 10, 4, '#cd66723c');
  const left = -23 + yaw * 14;
  const right = 23 + yaw * 14;
  eye(ctx, left, 10 - yaw * 3, pose.leftBlink, pose.brow, style);
  eye(ctx, right, 10 + yaw * 3, pose.rightBlink, pose.brow, style);
  ctx.save();
  ctx.translate(yaw * 22, 0);
  shape(ctx, 'M0-7 Q2 0 6 7 Q5 13-4 11 Q0 8-2 4Z', style.shade);
  ctx.restore();
  mouth(ctx, yaw * 17, pose.mouth, pose.smile, style);
  if (style.glasses) glasses(ctx, left, right, yaw);
  shape(ctx, style.fringe, style.hair);
  shape(ctx, style.part, style.sheen);
  ctx.restore();
}

export function drawCharacterFrame(ctx, image, pose, id) {
  const { width, height } = ctx.canvas;
  const style = styles[id];
  ctx.clearRect(0, 0, width, height);
  if (image && pose) {
    ctx.drawImage(image, 0, 0, width, height);
    portrait(ctx, pose, style);
    return;
  }
  // Use an illustrated holding frame while the instructor moves out of view.
  const size = Math.min(width, height);
  const backdrop = ctx.createLinearGradient(0, 0, width, height);
  backdrop.addColorStop(0, '#111c33');
  backdrop.addColorStop(1, style.backdrop);
  ctx.fillStyle = backdrop;
  ctx.fillRect(0, 0, width, height);
  ellipse(ctx, width / 2, height / 2, size * .34, size * .34, '#ffffff12');
  ellipse(ctx, width / 2, height / 2, size * .28, size * .28, style.accent + '30');
  portrait(ctx, { ...neutral, x: width / 2, y: height * .51, width: size * .34, height: size * .4 }, style);
}
