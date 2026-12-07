import {
  AudioSample, AudioSampleSink, AudioSampleSource, BufferTarget, CanvasSink,
  CanvasSource, Mp4OutputFormat, Output, WebMOutputFormat, canEncodeAudio,
} from 'mediabunny';
import { AUDIO_ENCODING, AUDIO_RATE, FPS, openInput } from './media.js';
import { drawFrame } from './draw.js';
import { clamp, layerEntry, overlapProgress, pictureAt, projectDuration, timeline } from './model.js';

const VIDEO_BITRATE = { 720: 5000000, 1080: 9000000 };

function stereo(sample) {
  const planes = Array.from({ length: sample.numberOfChannels }, (_, planeIndex) => {
    const data = new Float32Array(sample.numberOfFrames);
    sample.copyTo(data, { planeIndex, format: 'f32-planar' });
    return data;
  });
  const [left, right = left] = planes;
  if (planes.length > 2) {
    const center = planes.length === 4 ? null : planes[2];
    const surround = planes.length === 4 ? 2 : planes.length === 5 ? 3 : 4;
    for (let i = 0; i < sample.numberOfFrames; i++) {
      left[i] += (center?.[i] || 0) * Math.SQRT1_2 + (planes[surround]?.[i] || 0) * 0.5;
      right[i] += (center?.[i] || 0) * Math.SQRT1_2 + (planes[surround + 1]?.[i] || 0) * 0.5;
    }
  }
  return [left, right];
}

class AudioReader {
  constructor(track, offset, { start, end, volume, fadeIn = 0, fadeOut = 0 }) {
    this.offset = offset;
    this.start = start;
    this.end = end;
    this.volume = volume;
    this.fadeIn = fadeIn;
    this.fadeOut = fadeOut;
    this.samples = new AudioSampleSink(track).samples(start + offset - 0.05, end + offset + 0.05);
  }

  async advance() {
    const { value: sample, done } = await this.samples.next();
    if (done) return null;
    try {
      return {
        start: sample.timestamp, end: sample.timestamp + sample.duration,
        rate: sample.sampleRate, planes: stereo(sample),
      };
    } finally {
      sample.close();
    }
  }

  async mix(output, at) {
    const count = output.length / 2;
    const first = Math.max(0, Math.ceil((this.start - at) * AUDIO_RATE - 0.00001));
    const last = Math.min(count, Math.ceil((this.end - at) * AUDIO_RATE - 0.00001));
    if (first >= last) return;
    const sourceAt = at + this.offset;
    while (true) {
      this.packet ??= await this.advance();
      const packet = this.packet;
      if (!packet || packet.start >= sourceAt + last / AUDIO_RATE) break;
      const start = Math.max(first, Math.ceil((packet.start - sourceAt) * AUDIO_RATE - 0.00001));
      const end = Math.min(last, Math.ceil((packet.end - sourceAt) * AUDIO_RATE - 0.00001));
      const [left, right] = packet.planes;
      for (let index = start; index < end; index++) {
        const position = clamp((sourceAt + index / AUDIO_RATE - packet.start) * packet.rate, 0, left.length - 1);
        const low = Math.floor(position);
        const high = Math.min(low + 1, left.length - 1);
        const fraction = position - low;
        const time = at + index / AUDIO_RATE;
        const attack = this.fadeIn ? (time - this.start) / this.fadeIn : 1;
        const release = this.fadeOut ? (this.end - time) / this.fadeOut : 1;
        const gain = this.volume * clamp(Math.min(attack, release), 0, 1);
        output[index * 2] += (left[low] + (left[high] - left[low]) * fraction) * gain;
        output[index * 2 + 1] += (right[low] + (right[high] - right[low]) * fraction) * gain;
      }
      if (end >= last) break;
      this.packet = null;
    }
  }

  close() { return this.samples.return(); }
}

async function encodeSound(source, entries, layers, media, inputs, background, total) {
  const tracks = [...entries, ...layers].flatMap(({ clip, start, end, transition }, index) => {
    if (!clip.volume || !media.get(clip.assetId)?.hasAudio) return [];
    return [{
      assetId: clip.assetId, sourceIn: clip.in, start, end, volume: clip.volume,
      fadeIn: transition?.duration ?? 0, fadeOut: entries[index + 1]?.transition?.duration ?? 0,
    }];
  });
  if (background?.volume && background.start < total) {
    tracks.push({
      assetId: background.assetId, sourceIn: background.in, start: background.start,
      end: Math.min(total, background.start + background.out - background.in), volume: background.volume,
    });
  }
  const readers = new Map();
  const end = Math.round(total * AUDIO_RATE);
  try {
    for (let position = 0; position < end; position += 9600) {
      const length = Math.min(9600, end - position);
      const timestamp = position / AUDIO_RATE;
      const next = (position + length) / AUDIO_RATE;
      const data = new Float32Array(length * 2);
      for (const track of tracks) {
        if (timestamp >= track.end) {
          if (readers.has(track)) {
            await readers.get(track).close();
            readers.delete(track);
          }
          continue;
        }
        if (next <= track.start) continue;
        if (!readers.has(track)) {
          const asset = media.get(track.assetId);
          const audio = await inputs.get(asset.id).getPrimaryAudioTrack();
          if (!audio) throw new Error('An audio track could not be read.');
          readers.set(track, new AudioReader(audio, asset.origin + track.sourceIn - track.start, track));
        }
        await readers.get(track).mix(data, timestamp);
      }
      for (let index = 0; index < data.length; index++) data[index] = clamp(data[index], -1, 1);
      const sample = new AudioSample({ data, format: 'f32', sampleRate: AUDIO_RATE, numberOfChannels: 2, timestamp });
      try { await source.add(sample); }
      finally { sample.close(); }
    }
  } finally {
    for (const reader of readers.values()) await reader.close();
  }
}

const frameIndex = time => Math.ceil(time * FPS - 0.000001);

async function pictureReader(entry, canvas, asset, inputs) {
  if (!asset) return { next: () => null, close() {} };
  if (asset.kind === 'image') {
    const still = await createImageBitmap(asset.blob);
    return { next: () => still, close: () => still.close() };
  }
  const { clip, start, end } = entry;
  const track = await inputs.get(asset.id).getPrimaryVideoTrack();
  const firstTime = await track.getFirstTimestamp();
  const scale = Math.min(1, Math.max(canvas.width, canvas.height) / Math.max(asset.width, asset.height));
  const sink = new CanvasSink(track, {
    width: Math.max(1, Math.round(asset.width * scale)), height: Math.max(1, Math.round(asset.height * scale)), fit: 'contain',
  });
  function* times() {
    for (let index = frameIndex(start); index < frameIndex(end); index++) {
      yield Math.max(firstTime, asset.origin + clip.in + index / FPS - start);
    }
  }
  const frames = sink.canvasesAtTimestamps(times());
  return {
    async next() {
      const frame = (await frames.next()).value?.canvas;
      if (!frame) throw new Error('A frame could not be decoded from ' + asset.name + '.');
      return frame;
    },
    close: () => frames.return(),
  };
}

async function encodePicture(source, canvas, entries, layers, media, inputs, total) {
  const readers = new Map();
  let lastUpdate = -Infinity;
  const picture = async entry => {
    if (!entry) return null;
    const { id, assetId } = entry.clip;
    if (!readers.has(id)) readers.set(id, await pictureReader(entry, canvas, media.get(assetId), inputs));
    return readers.get(id).next();
  };
  try {
    for (let frame = 0; frame < frameIndex(total); frame++) {
      const time = frame / FPS;
      const { entry: main, outgoing, effect } = pictureAt(entries, time);
      const active = layers.filter(layer => time >= layer.start && time < layer.end && layer.clip.opacity > 0);
      const ids = new Set([main?.clip.id, outgoing?.clip.id, ...active.map(entry => entry.clip.id)]);
      for (const [id, reader] of readers) {
        if (ids.has(id)) continue;
        await reader.close();
        readers.delete(id);
      }
      const [background, previous, overlays] = await Promise.all([
        picture(main),
        picture(outgoing),
        Promise.all(active.map(async entry => ({ layer: entry.clip, picture: await picture(entry) }))),
      ]);
      const transition = outgoing ? {
        type: effect, progress: overlapProgress(main, time), clip: outgoing.clip,
        picture: previous, sourceTime: outgoing.clip.in + time - outgoing.start,
      } : null;
      drawFrame(canvas, main?.clip, background, main ? main.clip.in + time - main.start : 0, overlays, transition);
      await source.add(time, Math.min(1 / FPS, total - time), { keyFrame: frame % (FPS * 2) === 0 });
      if (performance.now() - lastUpdate >= 150) {
        self.postMessage({ progress: Math.min(0.98, time / total) });
        lastUpdate = performance.now();
      }
    }
  } finally {
    for (const reader of readers.values()) await reader.close();
  }
}

self.onmessage = async ({ data: { project, assets, profile, height, withAudio } }) => {
  const inputs = new Map();
  let output;
  try {
    const canvas = new OffscreenCanvas(height * 16 / 9, height);
    const format = profile.id === 'mp4' ? new Mp4OutputFormat({ fastStart: false }) : new WebMOutputFormat();
    const target = new BufferTarget();
    output = new Output({ format, target });
    const video = new CanvasSource(canvas, { codec: profile.video, bitrate: VIDEO_BITRATE[height], keyFrameInterval: 2 });
    output.addVideoTrack(video, { frameRate: FPS });
    if (withAudio && profile.audio === 'aac' && !await canEncodeAudio('aac', AUDIO_ENCODING)) {
      globalThis[Symbol.for('@mediabunny/aac-encoder:workerUrl')] = new URL('./aac-worker.js', self.location.href);
      const { registerAacEncoder } = await import('@mediabunny/aac-encoder');
      registerAacEncoder();
    }
    const audio = withAudio ? new AudioSampleSource({ codec: profile.audio, bitrate: AUDIO_ENCODING.bitrate }) : null;
    if (audio) output.addAudioTrack(audio);
    for (const asset of assets) if (asset.kind !== 'image') inputs.set(asset.id, openInput(asset.blob));
    const media = new Map(assets.map(asset => [asset.id, asset]));
    const entries = timeline(project.clips);
    const visualLayers = project.layers ?? [];
    const layers = visualLayers.map(layerEntry);
    const total = projectDuration(entries, visualLayers);
    await output.start();
    await Promise.all([
      encodePicture(video, canvas, entries, layers, media, inputs, total).then(() => video.close()),
      audio ? encodeSound(audio, entries, layers, media, inputs, project.audio, total).then(() => audio.close()) : null,
    ]);
    await output.finalize();
    self.postMessage({ buffer: target.buffer }, [target.buffer]);
  } catch (error) {
    self.postMessage({ error: error.message || 'The video could not be encoded.' });
    await output?.cancel().catch(() => {});
  } finally {
    for (const input of inputs.values()) input.dispose();
  }
};
