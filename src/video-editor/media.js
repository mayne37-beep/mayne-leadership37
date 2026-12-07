import { ALL_FORMATS, BlobSource, CanvasSink, Input, canEncodeAudio, canEncodeVideo } from 'mediabunny';
import { drawMedia } from './draw.js';
import { MIN_CLIP, seconds } from './model.js';

const imageType = /\.(avif|bmp|gif|jpe?g|png|webp)$/i;
export const AUDIO_RATE = 48000;
export const FPS = 30;
export const AUDIO_ENCODING = { numberOfChannels: 2, sampleRate: AUDIO_RATE, bitrate: 128000 };
export const openInput = blob => new Input({ formats: ALL_FORMATS, source: new BlobSource(blob) });

export async function inspectMedia(blob, name) {
  if (!blob.size) throw new Error('The file is empty.');
  const asset = { id: crypto.randomUUID(), name, size: blob.size };
  if (imageType.test(name) || /^image\/(avif|bmp|gif|jpeg|png|webp)$/.test(blob.type)) {
    try {
      const bitmap = await createImageBitmap(blob);
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 240;
        canvas.height = 135;
        drawMedia(canvas.getContext('2d'), bitmap, 240, 135, 'cover');
        return { ...asset, kind: 'image', width: bitmap.width, height: bitmap.height, thumb: canvas.toDataURL('image/webp', 0.75) };
      } finally {
        bitmap.close();
      }
    } catch {
      throw new Error('This image could not be opened.');
    }
  }
  const input = openInput(blob);
  try {
    if (!await input.canRead()) throw new Error('Choose a supported video, audio, or image file.');
    const [video, audio] = await Promise.all([input.getPrimaryVideoTrack(), input.getPrimaryAudioTrack()]);
    if (!video && !audio) throw new Error('No video or audio track was found.');
    if (video && !await video.canDecode()) throw new Error('This browser cannot decode this video. Try an H.264 MP4 or VP8/VP9 WebM.');
    if (audio && !await audio.canDecode()) throw new Error('This browser cannot decode the audio in this file. Try WebM, AAC, MP3, or WAV.');
    const tracks = [video, audio].filter(Boolean);
    const origin = Math.max(0, await input.getFirstTimestamp(tracks));
    const main = video || audio;
    const end = await main.getDurationFromMetadata();
    const duration = seconds((Number.isFinite(end) ? end : await main.computeDuration()) - origin);
    if (!Number.isFinite(duration) || duration < MIN_CLIP) throw new Error('This clip is too short or has an unreadable duration.');
    if (!video) return { ...asset, kind: 'audio', origin, duration };
    const [videoStart, width, height] = await Promise.all([video.getFirstTimestamp(), video.getDisplayWidth(), video.getDisplayHeight()]);
    const sample = await new CanvasSink(video, { width: 240, height: 135, fit: 'cover' })
      .getCanvas(Math.max(videoStart, origin + Math.min(0.4, duration / 2)));
    return {
      ...asset, kind: 'video', origin, duration, width, height, hasAudio: Boolean(audio),
      thumb: sample?.canvas.toDataURL('image/webp', 0.75),
    };
  } finally {
    input.dispose();
  }
}

const profiles = [
  { id: 'mp4', label: 'MP4 · H.264 / AAC', video: 'avc', audio: 'aac' },
  { id: 'webm', label: 'WebM · VP8 / Opus', video: 'vp8', audio: 'opus' },
];

export async function exportProfiles(height, withAudio) {
  const width = height * 16 / 9;
  const checks = await Promise.all(profiles.map(async profile => {
    const video = await canEncodeVideo(profile.video, { width, height, bitrate: 5000000 });
    const aacFallback = profile.audio === 'aac' && typeof WebAssembly === 'object';
    const audio = !withAudio || aacFallback || await canEncodeAudio(profile.audio, AUDIO_ENCODING);
    return video && audio ? profile : null;
  }));
  return checks.filter(Boolean);
}
