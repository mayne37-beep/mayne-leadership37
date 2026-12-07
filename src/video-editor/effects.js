import { paintTransition } from '../mayne-studio/transitions.js';

const columns = 40;
const rows = 23;
const tiles = Array.from({ length: columns * rows }, (_, index) => index);
let state = 0x4d61796e;
for (let index = tiles.length - 1; index > 0; index--) {
  state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
  const swap = Math.floor(state / 4294967296 * (index + 1));
  [tiles[index], tiles[swap]] = [tiles[swap], tiles[index]];
}

export function paintClipTransition(ctx, type, progress, outgoing, incoming) {
  if (type !== 'pixel' || progress <= 0 || progress >= 1) {
    paintTransition(ctx, type, progress, outgoing, incoming);
    return;
  }
  const { width, height } = ctx.canvas;
  ctx.drawImage(outgoing, 0, 0, width, height);
  ctx.save();
  ctx.beginPath();
  for (let index = 0; index < Math.floor(progress * tiles.length); index++) {
    const column = tiles[index] % columns;
    const row = Math.floor(tiles[index] / columns);
    const x = Math.floor(column * width / columns);
    const y = Math.floor(row * height / rows);
    const nextX = Math.floor((column + 1) * width / columns);
    const nextY = Math.floor((row + 1) * height / rows);
    ctx.rect(x, y, nextX - x, nextY - y);
  }
  ctx.clip();
  ctx.drawImage(incoming, 0, 0, width, height);
  ctx.restore();
}
