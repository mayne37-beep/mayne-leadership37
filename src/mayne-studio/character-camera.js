import { drawCharacterFrame } from '../character-mask/draw.js';
import { createFaceProcessor, supportsCharacterMasks } from '../character-mask/face-processor.js';
import { drawArtworkMaskFrame } from './mask-art.js';

export class CharacterCameras {
  constructor(onError) {
    this.feeds = new Map();
    this.onError = onError;
  }

  open(key) {
    const feed = { outputs: new Map() };
    this.feeds.set(key, feed);
    const fail = () => {
      if (this.feeds.get(key) !== feed || feed.failed) return;
      feed.failed = true;
      feed.processor?.close();
      feed.result?.bitmap.close();
      feed.result = null;
      this.onError?.('Character tracking is unavailable. Choose Off to restore the camera.');
    };
    feed.fail = fail;
    try {
      if (!supportsCharacterMasks()) { fail(); return feed; }
      feed.processor = createFaceProcessor();
      feed.processor.initialized.then(() => { feed.ready = true; }, fail);
    } catch { fail(); }
    return feed;
  }

  async analyze(key, feed, video, now) {
    feed.busy = true;
    feed.videoTime = video.currentTime;
    feed.next = now + 50;
    const width = video.videoWidth;
    const height = video.videoHeight;
    const scale = Math.min(1, 960 / width, 720 / height);
    try {
      const bitmap = await createImageBitmap(video, {
        resizeWidth: Math.max(1, Math.round(width * scale)),
        resizeHeight: Math.max(1, Math.round(height * scale)),
      });
      const result = await feed.processor.analyze(bitmap, now);
      if (this.feeds.get(key) !== feed) { result.bitmap.close(); return; }
      feed.result?.bitmap.close();
      feed.result = result;
    } catch { feed.fail(); }
    finally { feed.busy = false; }
  }

  drawable(key, video, character, now, artwork) {
    const feed = this.feeds.get(key) ?? this.open(key);
    feed.seen = now;
    if (feed.ready && !feed.failed && !feed.busy && now >= (feed.next ?? 0) && feed.videoTime !== video.currentTime) {
      this.analyze(key, feed, video, now);
    }
    const result = feed.result ?? null;
    let output = feed.outputs.get(character);
    if (!output) {
      output = { canvas: document.createElement('canvas') };
      feed.outputs.set(character, output);
    }
    if (output.result !== result || output.image !== artwork?.image) {
      const width = result?.bitmap.width ?? 640;
      const height = result?.bitmap.height ?? 360;
      if (output.canvas.width !== width) output.canvas.width = width;
      if (output.canvas.height !== height) output.canvas.height = height;
      const ctx = output.canvas.getContext('2d');
      if (artwork) drawArtworkMaskFrame(ctx, result?.bitmap, result?.pose, artwork);
      else drawCharacterFrame(ctx, result?.bitmap, result?.pose, character);
      output.tracking = Boolean(result?.pose && (!artwork || artwork.image));
      output.result = result;
      output.image = artwork?.image;
    }
    return output;
  }

  release(key) {
    const feed = this.feeds.get(key);
    if (!feed) return;
    this.feeds.delete(key);
    feed.processor?.close();
    feed.result?.bitmap.close();
  }

  trim(now) {
    for (const [key, feed] of this.feeds) if (now - feed.seen > 3000) this.release(key);
  }
}
