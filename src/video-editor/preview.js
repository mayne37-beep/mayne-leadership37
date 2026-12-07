import { entryAt, clamp } from './model.js';
import { drawFrame } from './draw.js';

function waitFor(element, event, signal) {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => finish(new Error('Media took too long to load.')), 12000);
    const fail = () => finish(new Error('The browser could not play this media.'));
    const abort = () => finish(signal.reason);
    function done() { finish(); }
    function finish(error) {
      clearTimeout(timeout);
      element.removeEventListener(event, done);
      element.removeEventListener('error', fail);
      signal.removeEventListener('abort', abort);
      if (error) reject(error);
      else resolve();
    }
    element.addEventListener(event, done, { once: true });
    element.addEventListener('error', fail, { once: true });
    signal.addEventListener('abort', abort, { once: true });
    if (signal.aborted) abort();
  });
}

async function prepare(element, url, time, signal) {
  signal.throwIfAborted();
  if (element.src !== url) {
    element.src = url;
    element.load();
  }
  if (element.error) throw new Error('The browser could not play this media.');
  if (element.readyState < 2) await waitFor(element, 'loadeddata', signal);
  const end = Number.isFinite(element.duration) ? element.duration : Infinity;
  const target = clamp(time, 0, Math.max(0, end - 0.001));
  if (Math.abs(element.currentTime - target) > 0.006) element.currentTime = target;
  if (element.seeking) await waitFor(element, 'seeked', signal);
}

export class Preview {
  video = document.createElement('video');
  music = new Audio();
  resources = new Map();
  running = false;
  time = 0;
  entries = [];

  constructor(canvas, load, onTime, onError) {
    this.canvas = canvas;
    this.load = load;
    this.onTime = onTime;
    this.onError = onError;
    this.video.playsInline = true;
    this.video.preload = 'auto';
    this.music.preload = 'auto';
  }

  update(project, entries) {
    this.project = project;
    this.entries = entries;
    this.total = entries.at(-1)?.end || 0;
  }

  resource(asset) {
    if (!this.resources.has(asset.id)) {
      const task = this.load(asset.id).then(async blob => {
        if (!blob) throw new Error('A source file is missing from this browser.');
        if (asset.kind === 'image') return createImageBitmap(blob);
        return URL.createObjectURL(blob);
      });
      this.resources.set(asset.id, task);
      task.catch(() => {
        if (this.resources.get(asset.id) === task) this.resources.delete(asset.id);
      });
    }
    return this.resources.get(asset.id);
  }

  clearMedia() {
    this.stop();
    for (const element of [this.video, this.music]) {
      element.removeAttribute('src');
      element.load();
    }
    for (const resource of this.resources.values()) resource.then(value => {
      if (typeof value === 'string') URL.revokeObjectURL(value);
      else value.close();
    }, () => {});
    this.resources.clear();
  }

  stop() {
    this.pending?.abort();
    this.pending = null;
    cancelAnimationFrame(this.frameRequest);
    this.video.pause();
    this.music.pause();
    this.running = false;
    this.onTime(this.time, false);
  }

  async alignMusic(time, signal, play) {
    const audio = this.project.audio;
    if (!audio || audio.volume === 0 || time < audio.start || time >= audio.start + audio.out - audio.in || time >= this.total) {
      this.music.pause();
      this.musicActive = false;
      return;
    }
    this.musicActive = true;
    const asset = this.project.media.find(item => item.id === audio.assetId);
    this.music.volume = audio.volume;
    const url = await this.resource(asset);
    await prepare(this.music, url, asset.origin + audio.in + time - audio.start, signal);
    if (play && !signal.aborted) await this.music.play();
  }

  async seek(value, play = false) {
    this.stop();
    this.time = clamp(value, 0, this.total);
    const controller = new AbortController();
    this.pending = controller;
    const { signal } = controller;
    const entry = entryAt(this.entries, this.time);
    this.running = play && Boolean(entry);
    this.onTime(this.time, this.running);
    if (!entry) return;
    const { clip } = entry;
    const asset = this.project.media.find(item => item.id === clip.assetId);
    const sourceTime = Math.min(clip.out - 0.001, clip.in + this.time - entry.start);
    let source;
    try {
      const picture = async () => {
        if (!asset) return;
        const resource = await this.resource(asset);
        signal.throwIfAborted();
        if (asset.kind === 'image') {
          source = resource;
          return;
        }
        this.video.volume = clip.volume;
        await prepare(this.video, resource, asset.origin + sourceTime, signal);
        source = this.video;
      };
      await Promise.all([picture(), play ? this.alignMusic(this.time, signal, false) : null]);
      signal.throwIfAborted();
      drawFrame(this.canvas, clip, source, sourceTime);
      if (!play) return;
      await Promise.all([
        source === this.video ? this.video.play() : null,
        this.musicActive ? this.music.play() : null,
      ]);
      signal.throwIfAborted();
      const started = performance.now();
      const from = this.time;
      const tick = now => {
        if (signal.aborted) return;
        let next = from + (now - started) / 1000;
        if (source === this.video && !this.video.ended) next = Math.max(from, entry.start + this.video.currentTime - asset.origin - clip.in);
        if (next >= entry.end - 0.003 || (source === this.video && this.video.ended)) {
          this.seek(entry.end, entry.end < this.total);
          return;
        }
        this.time = next;
        const audio = this.project.audio;
        const musicOn = audio && audio.volume > 0 && next >= audio.start && next < audio.start + audio.out - audio.in;
        if (Boolean(musicOn) !== this.musicActive) this.alignMusic(next, signal, true).catch(error => {
          if (!signal.aborted) { this.stop(); this.onError(error); }
        });
        drawFrame(this.canvas, clip, source, clip.in + next - entry.start);
        this.onTime(next, true);
        this.frameRequest = requestAnimationFrame(tick);
      };
      this.frameRequest = requestAnimationFrame(tick);
    } catch (error) {
      if (!signal.aborted) { this.stop(); this.onError(error); }
    }
  }

  toggle() {
    if (this.running) this.stop();
    else this.seek(this.time >= this.total ? 0 : this.time, true);
  }
}
