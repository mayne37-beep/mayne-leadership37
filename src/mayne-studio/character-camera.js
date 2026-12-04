import { drawCharacterFrame } from '../character-mask/draw.js';
import { createFaceProcessor, supportsCharacterMasks } from '../character-mask/face-processor.js';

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

  async analyze(key, feed, frame, version, now) {
    feed.busy = true;
    feed.version = version;
    feed.next = now + 50;
    const width = frame.videoWidth || frame.width;
    const height = frame.videoHeight || frame.height;
    const scale = Math.min(1, 960 / width, 720 / height);
    try {
      const bitmap = await createImageBitmap(frame, {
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

  drawable(key, frame, character, now) {
    const feed = this.feeds.get(key) ?? this.open(key);
    feed.seen = now;
    const version = frame?.videoWidth ? frame.currentTime : frame;
    if (frame && feed.ready && !feed.failed && !feed.busy && now >= (feed.next ?? 0) && feed.version !== version) {
      this.analyze(key, feed, frame, version, now);
    }
    const result = frame ? feed.result ?? null : null;
    let output = feed.outputs.get(character);
    if (!output) {
      output = { canvas: document.createElement('canvas') };
      feed.outputs.set(character, output);
    }
    if (output.result !== result) {
      const width = result?.bitmap.width ?? 640;
      const height = result?.bitmap.height ?? 360;
      if (output.canvas.width !== width) output.canvas.width = width;
      if (output.canvas.height !== height) output.canvas.height = height;
      drawCharacterFrame(output.canvas.getContext('2d'), result?.bitmap, result?.pose, character);
      output.result = result;
    }
    return output.canvas;
  }

  release(key) {
    const feed = this.feeds.get(key);
    this.feeds.delete(key);
    feed.processor?.close();
    feed.result?.bitmap.close();
  }

  disconnect(id) {
    for (const key of this.feeds.keys()) if (key.startsWith(id + ':')) this.release(key);
  }

  trim(now) {
    for (const [key, feed] of this.feeds) if (now - feed.seen > 3000) this.release(key);
  }
}
