import { createFaceProcessor, supportsCharacterMasks } from '../character-mask/face-processor.js';
import { defaultMaskFit, maskFit } from './masks.js';

export const maskFileAccept = 'image/png,image/webp';
const maxImageBytes = 16 * 1024 * 1024;
const artworkSize = 768;

async function measureArtwork(canvas) {
  if (!supportsCharacterMasks()) return defaultMaskFit;
  let processor;
  let deadline;
  try {
    processor = createFaceProcessor();
    deadline = setTimeout(() => processor.close(), 8000);
    const { bitmap, pose } = await processor.analyze(await createImageBitmap(canvas), performance.now(), true);
    bitmap.close();
    return maskFit(pose?.fit);
  } catch {
    return defaultMaskFit;
  } finally {
    clearTimeout(deadline);
    processor?.close();
  }
}

function transparentBounds(context, width, height) {
  const pixels = context.getImageData(0, 0, width, height).data;
  let left = width, right = -1, top = height, bottom = -1, transparent = 0;
  for (let index = 3; index < pixels.length; index += 4) {
    if (pixels[index] < 24) { transparent++; continue; }
    const pixel = (index - 3) / 4;
    const x = pixel % width;
    const y = Math.floor(pixel / width);
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  }
  if (transparent < width * height * .015) throw new Error('Choose a head cutout with a transparent background.');
  if (right - left < 32 || bottom - top < 32) throw new Error('The cutout is too small. Use a larger image of the head.');
  return [left, top, right - left + 1, bottom - top + 1];
}

export async function prepareMaskArtwork(file) {
  if (!file?.size || !['image/png', 'image/webp'].includes(file.type)) throw new Error('Choose a transparent PNG or WebP.');
  if (file.size > maxImageBytes) throw new Error('Choose a mask image under 16 MB.');
  const image = await createImageBitmap(file).catch(() => { throw new Error('This image could not be opened.'); });
  let artwork;
  try {
    const scale = Math.min(1, artworkSize / Math.max(image.width, image.height));
    const width = Math.max(1, Math.round(image.width * scale));
    const height = Math.max(1, Math.round(image.height * scale));
    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(image, 0, 0, width, height);
    const [left, top, cutWidth, cutHeight] = transparentBounds(ctx, width, height);
    const border = Math.ceil(Math.max(cutWidth, cutHeight) * .025);
    artwork = new OffscreenCanvas(cutWidth + 2 * border, cutHeight + 2 * border);
    artwork.getContext('2d').drawImage(canvas, left, top, cutWidth, cutHeight, border, border, cutWidth, cutHeight);
  } finally { image.close(); }

  const [fit, blob] = await Promise.all([measureArtwork(artwork), artwork.convertToBlob({ type: 'image/webp', quality: .94 })]);
  const extension = blob.type === 'image/webp' ? 'webp' : 'png';
  return { fit, file: new File([blob], file.name.replace(/\.[^.]+$/, '') + '.' + extension, { type: blob.type }) };
}

function blinkEye(ctx, image, eye, amount, imageWidth, imageHeight) {
  if (!eye || amount < .12) return;
  const [relativeX, relativeY, relativeWidth] = eye;
  const x = relativeX * imageWidth;
  const y = relativeY * imageHeight;
  const radiusX = relativeWidth * imageWidth * .78;
  const radiusY = imageHeight * .046;
  const opening = radiusY * .39;
  const closed = opening * (1 - .93 * amount);
  const bounds = [y - radiusY, y - opening, y + opening, y + radiusY];
  const moved = [bounds[0], y - closed, y + closed, bounds[3]];
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(x, y, radiusX, radiusY, 0, 0, Math.PI * 2);
  ctx.clip();
  for (let i = 0; i < 3; i++) {
    ctx.drawImage(image, x - radiusX, bounds[i], radiusX * 2, bounds[i + 1] - bounds[i],
      x - radiusX, moved[i], radiusX * 2, moved[i + 1] - moved[i]);
  }
  ctx.restore();
}

function mouthMovement(ctx, feature, amount, imageWidth, imageHeight) {
  if (!feature || amount < .14) return;
  const [x, y, width] = feature;
  const cx = x * imageWidth;
  const cy = y * imageHeight;
  const opening = (amount - .14) * imageHeight * .038;
  ctx.fillStyle = '#2d171b';
  ctx.beginPath();
  ctx.ellipse(cx, cy + opening * .15, width * imageWidth * .38, opening, 0, 0, Math.PI * 2);
  ctx.fill();
}

export function drawArtworkMaskFrame(ctx, image, pose, artwork) {
  const { width, height } = ctx.canvas;
  const portrait = artwork.image;
  ctx.clearRect(0, 0, width, height);
  if (!pose || !portrait) {
    const background = ctx.createLinearGradient(0, 0, width, height);
    background.addColorStop(0, '#101a2b');
    background.addColorStop(1, '#25344c');
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, width, height);
    if (portrait) {
      const scale = height * .62 / Math.max(portrait.naturalWidth, portrait.naturalHeight);
      const w = portrait.naturalWidth * scale, h = portrait.naturalHeight * scale;
      ctx.drawImage(portrait, (width - w) / 2, (height - h) / 2, w, h);
    }
    return;
  }

  const fit = artwork.fit ?? defaultMaskFit;
  const w = portrait.naturalWidth, h = portrait.naturalHeight;
  ctx.drawImage(image, 0, 0, width, height);
  ctx.save();
  ctx.translate(pose.x, pose.y);
  ctx.rotate(pose.roll);
  const scaleX = pose.width * 1.08 / (fit.width * w);
  const scaleY = pose.height * 1.055 / (fit.height * h);
  ctx.transform(scaleX, 0, pose.yaw * scaleX * .10, scaleY, 0, 0);
  ctx.translate(-fit.x * w, -fit.y * h);
  ctx.drawImage(portrait, 0, 0);
  blinkEye(ctx, portrait, fit.leftEye, pose.leftBlink, w, h);
  blinkEye(ctx, portrait, fit.rightEye, pose.rightBlink, w, h);
  mouthMovement(ctx, fit.mouth, pose.mouth, w, h);
  ctx.restore();
}
