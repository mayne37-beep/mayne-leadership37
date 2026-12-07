import {
  AudioSample, AudioSampleSink, AudioSampleSource, BufferTarget, CanvasSink,
  CanvasSource, Mp4OutputFormat, Output, WebMOutputFormat, canEncodeAudio,
} from 'mediabunny';
import { AUDIO_ENCODING, AUDIO_RATE, FPS, openInput } from './media.js';
import { drawFrame } from './draw.js';
import { clamp, timeline } from './model.js';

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
  constructor(track, offset, start, end, volume) {
    this.offset = offset;
    this.start = start;
    this.end = end;
    this.volume = volume;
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
        output[index * 2] += (left[low] + (left[high] - left[low]) * fraction) * this.volume;
        output[index * 2 + 1] += (right[low] + (right[high] - right[low]) * fraction) * this.volume;
      }
      if (end >= last) break;
      this.packet = null;
    }
  }

  close() { return this.samples.return(); }
}

async function encodeSound(source, entries, media, inputs, background, total) {
  const open = async (assetId, inPoint, start, end, volume) => {
    if (!assetId || !volume || start >= end) return null;
    const asset = media.get(assetId);
    if (asset.kind !== 'audio' && !asset.hasAudio) return null;
    const audio = await inputs.get(assetId).getPrimaryAudioTrack();
    if (!audio) throw new Error('An audio track could not be read.');
    return new AudioReader(audio, asset.origin + inPoint - start, start, end, volume);
  };
  const bed = background && await open(background.assetId, background.in, background.start,
    Math.min(total, background.start + background.out - background.in), background.volume);
  let position = 0;
  try {
    for (const entry of entries) {
      const end = Math.round(entry.end * AUDIO_RATE);
      const clip = entry.clip;
      const voice = await open(clip.assetId, clip.in, entry.start, entry.end, clip.volume);
      try {
        while (position < end) {
          const length = Math.min(9600, end - position);
          const data = new Float32Array(length * 2);
          const timestamp = position / AUDIO_RATE;
          await voice?.mix(data, timestamp);
          await bed?.mix(data, timestamp);
          for (let index = 0; index < data.length; index++) data[index] = clamp(data[index], -1, 1);
          const sample = new AudioSample({ data, format: 'f32', sampleRate: AUDIO_RATE, numberOfChannels: 2, timestamp });
          try { await source.add(sample); }
          finally { sample.close(); }
          position += length;
        }
      } finally {
        await voice?.close();
      }
    }
  } finally {
    await bed?.close();
  }
}

async function encodePicture(source, canvas, entries, media, inputs, total) {
  let frame = 0;
  let lastUpdate = -Infinity;
  for (const { clip, start, end } of entries) {
    const asset = media.get(clip.assetId);
    const frameEnd = Math.ceil(end * FPS - 0.000001);
    let frames;
    let still;
    if (asset?.kind === 'video') {
      const track = await inputs.get(asset.id).getPrimaryVideoTrack();
      const firstTime = await track.getFirstTimestamp();
      const scale = Math.min(1, Math.max(canvas.width, canvas.height) / Math.max(asset.width, asset.height));
      const sink = new CanvasSink(track, {
        width: Math.max(1, Math.round(asset.width * scale)), height: Math.max(1, Math.round(asset.height * scale)), fit: 'contain',
      });
      function* times() {
        for (let index = frame; index < frameEnd; index++) {
          yield Math.max(firstTime, asset.origin + clip.in + index / FPS - start);
        }
      }
      frames = sink.canvasesAtTimestamps(times());
    }
    if (asset?.kind === 'image') still = await createImageBitmap(asset.blob);
    try {
      for (; frame < frameEnd; frame++) {
        const time = frame / FPS;
        const picture = frames ? (await frames.next()).value?.canvas : still;
        if (frames && !picture) throw new Error('A frame could not be decoded from ' + asset.name + '.');
        drawFrame(canvas, clip, picture, clip.in + time - start);
        await source.add(time, Math.min(1 / FPS, total - time), { keyFrame: frame % (FPS * 2) === 0 });
        if (performance.now() - lastUpdate >= 150) {
          self.postMessage({ progress: Math.min(0.98, time / total) });
          lastUpdate = performance.now();
        }
      }
    } finally {
      await frames?.return();
      still?.close();
    }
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
    const total = entries.at(-1).end;
    await output.start();
    await Promise.all([
      encodePicture(video, canvas, entries, media, inputs, total).then(() => video.close()),
      audio ? encodeSound(audio, entries, media, inputs, project.audio, total).then(() => audio.close()) : null,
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
