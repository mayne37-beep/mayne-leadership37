import { findVoice } from './preferences.js';

const workletPath = '/assets/live-classroom-character-voice.js?v=1';

export function supportsVoice() {
  return typeof (globalThis.AudioContext ?? globalThis.webkitAudioContext) === 'function' &&
    typeof AudioWorkletNode === 'function';
}

export async function createCharacterVoice({ microphone, preset, signal, onError, beforeCapture }) {
  const Context = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  if (!supportsVoice()) throw new Error('Voice effects require a browser with AudioWorklet support.');
  const context = new Context();
  let source;
  let raw;
  let output;
  let worklet;
  let stopped = false;

  function stop() {
    if (stopped) return;
    stopped = true;
    signal.removeEventListener('abort', stop);
    source?.disconnect();
    worklet?.disconnect();
    raw?.stop();
    output?.stop();
    if (context.state !== 'closed') context.close().catch(() => {});
  }

  function failed() {
    if (stopped) return;
    stop();
    onError('Character voice stopped. Unmute to retry.');
  }

  function setPreset(id) {
    const { semitones, robot } = findVoice(id);
    worklet.port.postMessage({ semitones, robot });
  }

  try {
    signal.throwIfAborted();
    signal.addEventListener('abort', stop, { once: true });
    const resumed = context.resume();
    const ready = context.audioWorklet.addModule(workletPath);
    const devices = Promise.resolve(beforeCapture).then(() => {
      signal.throwIfAborted();
      return navigator.mediaDevices.getUserMedia({ video: false, audio: {
        ...(microphone ? { deviceId: { exact: microphone } } : {}),
        echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1,
      } });
    }).then(stream => {
      if (stopped) { stream.getTracks().forEach(track => track.stop()); signal.throwIfAborted(); return; }
      [raw] = stream.getAudioTracks();
      if (!raw) throw new Error('The microphone did not provide audio.');
      source = context.createMediaStreamSource(stream);
    });
    let timeout;
    try {
      const deadline = new Promise((_, reject) => { timeout = setTimeout(() =>
        reject(new Error('The character microphone did not start. Check permission and try again.')), 14000); });
      await Promise.race([Promise.all([resumed, ready, devices]), deadline]);
    } finally { clearTimeout(timeout); }
    signal.throwIfAborted();
    const destination = context.createMediaStreamDestination();
    worklet = new AudioWorkletNode(context, 'mayne-character-voice', { outputChannelCount: [1] });
    worklet.onprocessorerror = failed;
    raw.addEventListener('ended', failed, { once: true });
    [output] = destination.stream.getAudioTracks();
    output.contentHint = 'speech';
    output.addEventListener('ended', failed, { once: true });
    setPreset(preset);
    source.connect(worklet).connect(destination);
    return { track: output, stop, setPreset };
  } catch (error) {
    stop();
    throw error;
  }
}
