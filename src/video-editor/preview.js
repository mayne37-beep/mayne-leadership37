import { clamp, layerEntry, overlapProgress, pictureAt, projectDuration } from './model.js';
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
  if (element.readyState < 1) await waitFor(element, 'loadedmetadata', signal);
  const end = Number.isFinite(element.duration) ? element.duration : Infinity;
  const target = clamp(time, 0, Math.max(0, end - 0.001));
  if (Math.abs(element.currentTime - target) > 0.006) element.currentTime = target;
  if (element.seeking) await waitFor(element, 'seeked', signal);
  if (element.readyState < 2) await waitFor(element, 'canplay', signal);
}

function videoElement() {
  const video = document.createElement('video');
  video.playsInline = true;
  video.preload = 'auto';
  return video;
}

function releaseElement(element) {
  element.removeAttribute('src');
  element.load();
}

export class Preview {
  videos = new Map();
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
    this.music.preload = 'auto';
  }

  update(project, entries) {
    this.project = project;
    this.entries = entries;
    this.layers = (project.layers ?? []).map(layerEntry);
    this.total = projectDuration(entries, project.layers ?? []);
    this.boundaries = [...new Set([
      this.total, ...[...entries, ...this.layers].flatMap(entry => [entry.start, entry.end]),
    ])].sort((left, right) => left - right);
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
    for (const element of [this.music, ...this.videos.values()]) releaseElement(element);
    this.videos.clear();
    this.stage = null;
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
    this.music.pause();
    for (const video of this.videos.values()) video.pause();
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

  getVideo(id) {
    if (!this.videos.has(id)) this.videos.set(id, videoElement());
    return this.videos.get(id);
  }

  async loadPicture(entry, time, signal) {
    if (!entry) return null;
    const { clip, start } = entry;
    const asset = this.project.media.find(item => item.id === clip.assetId);
    if (!asset) return { clip, start };
    const resource = await this.resource(asset);
    signal.throwIfAborted();
    if (asset.kind === 'image') return { clip, start, picture: resource };
    const element = this.getVideo(clip.id);
    const offset = asset.origin + clip.in - start;
    element.volume = clip.volume;
    element.muted = clip.volume === 0;
    await prepare(element, resource, time + offset, signal);
    return { clip, start, picture: element, player: element, offset };
  }

  paint(time, movingLayer) {
    if (!this.stage) return;
    const { base, outgoing, layers, scene } = this.stage;
    const sourceTime = base ? base.clip.in + time - base.start : 0;
    let transition = null;
    if (outgoing) {
      const progress = overlapProgress(scene.entry, time);
      if (base.player) base.player.volume = base.clip.volume * progress;
      if (outgoing.player) outgoing.player.volume = outgoing.clip.volume * (1 - progress);
      transition = { ...outgoing, type: scene.effect, progress, sourceTime: outgoing.clip.in + time - outgoing.start };
    }
    drawFrame(this.canvas, base?.clip, base?.picture, sourceTime, layers.map(({ clip, picture }) => ({
      layer: movingLayer?.id === clip.id ? movingLayer : clip, picture,
    })), transition);
  }

  async seek(value, play = false) {
    this.stop();
    this.time = clamp(value, 0, this.total);
    this.stage = null;
    const controller = new AbortController();
    this.pending = controller;
    const { signal } = controller;
    this.running = play && this.total > 0;
    this.onTime(this.time, this.running);
    if (!this.total) return;
    const at = Math.min(this.time, this.total - 0.001);
    const scene = pictureAt(this.entries, at);
    const active = this.layers.filter(layer => at >= layer.start && at < layer.end);
    const boundary = this.boundaries.find(end => end > this.time + 0.000001) ?? this.total;
    const upcoming = play ? this.entries.find(entry => entry.transition && entry.start === boundary) : null;
    const activeIds = new Set([
      scene.entry?.clip.id, scene.outgoing?.clip.id, upcoming?.clip.id, ...active.map(layer => layer.clip.id),
    ]);
    for (const [id, video] of this.videos) {
      if (activeIds.has(id)) continue;
      releaseElement(video);
      this.videos.delete(id);
    }
    try {
      const [base, outgoing, layers] = await Promise.all([
        this.loadPicture(scene.entry, at, signal),
        this.loadPicture(scene.outgoing, at, signal),
        Promise.all(active.map(layer => this.loadPicture(layer, at, signal))),
        play ? this.alignMusic(at, signal, false) : null,
      ]);
      signal.throwIfAborted();
      this.stage = { base, outgoing, layers, scene };
      this.paint(at);
      if (!play) return;
      const playing = [base, outgoing, ...layers].filter(picture => picture?.player);
      const transitionPlayers = outgoing ? [base, outgoing].filter(picture => picture.player) : [];
      const clocks = transitionPlayers.length ? transitionPlayers : playing.slice(0, 1);
      const effectDuration = scene.entry?.transition?.duration ?? 0;
      const synchronized = transitionPlayers.length > 1;
      const maxEffectStep = Math.max(1 / 60, effectDuration / 6);
      const maxLead = Math.min(0.075, maxEffectStep);
      const held = new Set();
      const fail = error => {
        if (!signal.aborted) { this.stop(); this.onError(error); }
      };
      const startPlayer = player => player.play().catch(error => {
        if (error.name !== 'AbortError' || !held.has(player)) fail(error);
      });

      // A media element can advance several frames before every play promise
      // resolves. Paint as it advances so a delayed decoder cannot skip a cut.
      for (const item of playing) startPlayer(item.player);
      if (this.musicActive) startPlayer(this.music);
      if (upcoming) this.loadPicture(upcoming, upcoming.start, signal).catch(() => {});

      let lastTick = performance.now();
      const tick = now => {
        if (signal.aborted) return;
        const elapsed = Math.max(0, (now - lastTick) / 1000);
        lastTick = now;
        const media = clocks.filter(item => !item.player.ended);
        const positions = media.map(({ player, offset }) => player.currentTime - offset);
        let next = positions.length ? Math.max(this.time, Math.min(...positions)) : this.time + elapsed;
        if (outgoing) next = Math.min(next, this.time + maxEffectStep);
        if (next >= boundary - 0.003) {
          this.seek(boundary, boundary < this.total);
          return;
        }
        if (synchronized) {
          for (const { player, offset } of media) {
            const lead = player.currentTime - offset - next;
            if (lead > maxLead && !held.has(player)) {
              held.add(player);
              player.pause();
            } else if (lead <= maxLead / 2 && held.delete(player)) startPlayer(player);
          }
        }
        this.time = next;
        const audio = this.project.audio;
        const musicOn = audio && audio.volume > 0 && next >= audio.start && next < audio.start + audio.out - audio.in;
        if (Boolean(musicOn) !== this.musicActive) this.alignMusic(next, signal, true).catch(fail);
        this.paint(next);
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
