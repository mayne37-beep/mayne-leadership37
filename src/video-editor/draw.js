import { FRAME_LAYOUTS } from './model.js';
import { paintClipTransition } from './effects.js';

export function drawMedia(ctx, source, width, height, fit = 'contain') {
  const imageWidth = source.videoWidth || source.width;
  const imageHeight = source.videoHeight || source.height;
  if (!imageWidth || !imageHeight) return;
  const scale = (fit === 'cover' ? Math.max : Math.min)(width / imageWidth, height / imageHeight);
  const drawnWidth = imageWidth * scale;
  const drawnHeight = imageHeight * scale;
  ctx.drawImage(source, (width - drawnWidth) / 2, (height - drawnHeight) / 2, drawnWidth, drawnHeight);
}

function lines(ctx, value, width, maxLines) {
  const result = [];
  let line = '';
  const words = String(value || '').trim().split(/\s+/).flatMap(word => {
    if (ctx.measureText(word).width <= width) return [word];
    const pieces = [''];
    for (const character of word) {
      if (ctx.measureText(pieces.at(-1) + character).width > width) pieces.push('');
      pieces[pieces.length - 1] += character;
    }
    return pieces;
  });
  for (const word of words) {
    const next = line ? line + ' ' + word : word;
    if (line && ctx.measureText(next).width > width) {
      result.push(line);
      line = word;
    } else line = next;
  }
  if (line) result.push(line);
  if (result.length > maxLines) {
    result.length = maxLines;
    while (ctx.measureText(result[maxLines - 1] + '…').width > width) {
      result[maxLines - 1] = result[maxLines - 1].slice(0, -1);
    }
    result[maxLines - 1] += '…';
  }
  return result;
}

const font = (size, weight = 500) => weight + ' ' + size + 'px system-ui, sans-serif';

function title(ctx, clip) {
  const background = ctx.createLinearGradient(0, 0, 1280, 720);
  background.addColorStop(0, '#081328');
  background.addColorStop(1, '#204361');
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, 1280, 720);
  ctx.strokeStyle = '#a0c0db20';
  ctx.lineWidth = 2;
  for (const radius of [235, 310, 385, 460]) {
    ctx.beginPath();
    ctx.arc(1170, 475, radius, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#f3c779';
  ctx.fillRect(90, 216, 86, 5);
  ctx.font = font(78, 720);
  ctx.fillStyle = '#fff9eb';
  const heading = lines(ctx, clip.name, 1080, 3);
  heading.forEach((line, index) => ctx.fillText(line, 86, 320 + index * 82));
  ctx.font = font(33);
  ctx.fillStyle = '#c5d6e8';
  lines(ctx, clip.subtitle, 1020, 2).forEach((line, index) => ctx.fillText(line, 91, 306 + heading.length * 82 + index * 42));
}

function overlay(ctx, item) {
  const caption = item.style === 'caption';
  const center = item.style === 'center';
  ctx.font = font(caption ? 36 : 47, 690);
  const heading = lines(ctx, item.text, caption ? 1030 : 900, 2);
  const headingWidth = Math.max(...heading.map(line => ctx.measureText(line).width));
  ctx.font = font(27);
  const detail = caption ? [] : lines(ctx, item.detail, 900, 2);
  const detailWidth = Math.max(0, ...detail.map(line => ctx.measureText(line).width));
  const width = Math.max(130, headingWidth, detailWidth) + 60;
  const row = caption ? 42 : 55;
  const height = 30 + heading.length * row + detail.length * 34;
  const x = caption || center ? (1280 - width) / 2 : 62;
  const y = center ? (720 - height) / 2 : 670 - height;
  ctx.fillStyle = caption ? '#060d18ed' : '#0c1d33f2';
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, 10);
  ctx.fill();
  if (!caption) {
    ctx.fillStyle = '#f3c779';
    ctx.fillRect(x, y + 10, 5, height - 20);
  }
  ctx.textAlign = caption || center ? 'center' : 'left';
  const textX = caption || center ? 640 : x + 28;
  ctx.font = font(caption ? 36 : 47, 690);
  ctx.fillStyle = '#fff9ed';
  heading.forEach((line, index) => ctx.fillText(line, textX, y + row + index * row));
  ctx.font = font(27);
  ctx.fillStyle = '#d0deeb';
  detail.forEach((line, index) => ctx.fillText(line, textX, y + 30 + heading.length * row + index * 34));
}

function drawInFrame(ctx, source, box, fit, opacity = 1) {
  if (!source || !opacity) return;
  const x = box.x * 12.8;
  const y = box.y * 7.2;
  const width = box.width * 12.8;
  const height = box.height * 7.2;
  ctx.save();
  ctx.globalAlpha = opacity;
  ctx.beginPath();
  ctx.rect(x, y, width, height);
  ctx.clip();
  ctx.translate(x, y);
  drawMedia(ctx, source, width, height, fit);
  ctx.restore();
}

function context(canvas) {
  return canvas.getContext('2d', { alpha: false });
}

function setFrameScale(ctx, canvas) {
  ctx.setTransform(canvas.width / 1280, 0, 0, canvas.height / 720, 0, 0);
}

function drawBase(canvas, clip, source) {
  const ctx = context(canvas);
  ctx.save();
  setFrameScale(ctx, canvas);
  ctx.fillStyle = '#07101e';
  ctx.fillRect(0, 0, 1280, 720);
  if (clip?.kind === 'title') title(ctx, clip);
  else if (clip) drawInFrame(ctx, source, FRAME_LAYOUTS[clip.layout] || FRAME_LAYOUTS.full, clip.fit);
  ctx.restore();
}

const transitionBuffers = new WeakMap();
function buffersFor(canvas) {
  const { width, height } = canvas;
  let buffers = transitionBuffers.get(canvas);
  if (!buffers || buffers[0].width !== width || buffers[0].height !== height) {
    buffers = Array.from({ length: 2 }, () => {
      if (typeof OffscreenCanvas === 'function') return new OffscreenCanvas(width, height);
      const buffer = document.createElement('canvas');
      buffer.width = width;
      buffer.height = height;
      return buffer;
    });
    transitionBuffers.set(canvas, buffers);
  }
  return buffers;
}

export function drawFrame(canvas, clip, source, sourceTime, layers = [], transition = null) {
  const ctx = context(canvas);
  if (transition) {
    const [outgoing, incoming] = buffersFor(canvas);
    drawBase(outgoing, transition.clip, transition.picture);
    drawBase(incoming, clip, source);
    paintClipTransition(ctx, transition.type, transition.progress, outgoing, incoming);
  } else drawBase(canvas, clip, source);
  ctx.save();
  setFrameScale(ctx, canvas);
  for (const { layer, picture } of layers) drawInFrame(ctx, picture, layer.box, layer.fit, layer.opacity);
  const caption = transition && transition.progress < 0.5 ? transition : { clip, sourceTime };
  const text = caption.clip?.overlay;
  if (text?.text.trim() && caption.sourceTime >= text.in && caption.sourceTime < text.out) overlay(ctx, text);
  ctx.restore();
}
