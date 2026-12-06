import { useEffect, useRef, useState } from 'react';
import { loadCharacterBackground, saveCharacterBackground } from './character/background.js';
import { loadCharacterPreferences, normalizeCharacterPreferences, saveCharacterPreferences } from './character/preferences.js';
import { muteCharacterInput, publishCharacterInput, restorePhysicalInput } from './character/publication.js';
import { createCharacterVoice } from './character/voice.js';
import { participantCanSend } from './meeting-roles.js';

const loadRuntime = () => import('/assets/live-classroom-character-session.js?v=1');

function dispose(job) {
  job?.outgoing?.stop();
  job?.controller.abort();
  job?.session?.stop();
}

export function useCharacterStudio({ callRef, camera = '', microphone = '', onDetachCamera, notify = () => {} } = {}) {
  const [settings, setSettings] = useState(loadCharacterPreferences);
  const [customBackground, setCustomBackground] = useState(loadCharacterBackground);
  const [mode, setMode] = useState('off');
  const [track, setTrack] = useState(null);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const [voicePending, setVoicePending] = useState(false);
  const currentMode = useRef('off');
  const config = useRef(settings);
  const custom = useRef(customBackground);
  const videoJob = useRef(null);
  const audioJob = useRef(null);
  const audioIntent = useRef(false);
  const callOf = () => callRef?.current;

  function changeMode(value) {
    currentMode.current = value;
    setMode(value);
  }

  function stopVideo() {
    const previous = videoJob.current;
    videoJob.current = null;
    dispose(previous);
    setTrack(null);
    setPending(false);
    setStatus('');
  }

  function stopAudio() {
    const previous = audioJob.current;
    audioJob.current = null;
    dispose(previous);
    setVoicePending(false);
  }

  useEffect(() => () => {
    dispose(videoJob.current);
    dispose(audioJob.current);
    videoJob.current = null;
    audioJob.current = null;
  }, []);

  function changes(patch) {
    const next = normalizeCharacterPreferences({ ...config.current, ...patch });
    config.current = next;
    setSettings(next);
    saveCharacterPreferences(next);
    videoJob.current?.session?.configure(next, custom.current).catch(() => setError('This character or background could not be opened.'));
    audioJob.current?.session?.setPreset(next.voice);
  }

  async function chooseBackground(file) {
    try {
      custom.current = await saveCharacterBackground(file);
      setCustomBackground(custom.current);
      changes({ scene: 'custom' });
    } catch (problem) { setError(problem.message || 'This background could not be opened.'); }
  }

  function validCall(call, kind) {
    return call && call === callOf() && !call.isDestroyed() && call.meetingState() === 'joined-meeting' &&
      participantCanSend(call.participants().local, kind);
  }

  function mute(call, kind) {
    if (!call || call !== callOf() || call.isDestroyed()) return;
    try { muteCharacterInput(call, kind); } catch {}
  }

  function pauseClassroomCamera(call) {
    mute(call, 'video');
    onDetachCamera?.();
  }

  async function prepareVideo(device, demo = false) {
    stopVideo();
    const job = { controller: new AbortController(), device, demo };
    videoJob.current = job;
    setPending(true);
    setStatus(demo ? 'Preparing sample animation…' : 'Starting the camera and motion tracking…');
    const { signal } = job.controller;
    try {
      const runtime = await loadRuntime();
      signal.throwIfAborted();
      job.session = await runtime.createCharacterSession({
        preferences: config.current, camera: device, customBackground: custom.current, signal, demo,
        onStatus: message => { if (videoJob.current === job) setStatus(message); },
        onError: message => {
          if (videoJob.current !== job) return;
          if (currentMode.current === 'live') pauseClassroomCamera(callOf());
          stopVideo();
          setError(message);
          notify(message);
        },
      });
      signal.throwIfAborted();
      await job.session.configure(config.current, custom.current);
      signal.throwIfAborted();
      setTrack(job.session.track);
      return job;
    } catch (problem) {
      if (videoJob.current !== job) return null;
      stopVideo();
      const message = problem.name === 'NotAllowedError' ? 'Allow camera access in your browser to use Character Studio.' :
        problem.name === 'NotReadableError' ? 'The camera is busy. Close other apps using it and try again.' :
        problem.name === 'OverconstrainedError' ? 'The selected camera is unavailable. Choose another camera and try again.' :
        problem.message || 'The character camera could not start.';
      setError(message);
      throw new Error(message);
    } finally { if (videoJob.current === job) setPending(false); }
  }

  async function turnVideo(call, enabled, device = camera) {
    if (currentMode.current !== 'live') return;
    if (enabled && !validCall(call, 'video')) return;
    pauseClassroomCamera(call);
    const previous = videoJob.current;
    previous?.outgoing?.stop();
    if (!enabled) { stopVideo(); return; }
    setError('');
    const job = previous?.device === device && !previous?.demo && previous?.session?.track.readyState === 'live'
      ? previous : await prepareVideo(device);
    if (!job) return;
    // The existing animated session can be reused after rehearsal or a breakout move.
    const stillCurrent = () => currentMode.current === 'live' && job === videoJob.current && validCall(call, 'video');
    setPending(true);
    try {
      job.outgoing = await publishCharacterInput(call, 'video', job.session.track, stillCurrent);
    } catch {
      if (stillCurrent()) {
        pauseClassroomCamera(call);
        setError('The classroom could not receive the animated camera. Turn Camera on to retry.');
        throw new Error('Could not send the character. Your camera is off.');
      }
    } finally { if (videoJob.current === job) setPending(false); }
  }

  async function turnAudio(call, enabled, device = microphone) {
    if (currentMode.current !== 'live') return;
    if (enabled && !validCall(call, 'audio')) return;
    mute(call, 'audio');
    const previous = audioJob.current;
    previous?.outgoing?.stop();
    if (!enabled) { stopAudio(); return; }
    if (previous?.device !== device || previous?.session?.track.readyState !== 'live') stopAudio();
    const job = audioJob.current ?? { controller: new AbortController(), device };
    audioJob.current = job;
    const stillCurrent = () => currentMode.current === 'live' && job === audioJob.current && validCall(call, 'audio');
    setVoicePending(true);
    try {
      job.session ??= await createCharacterVoice({
        microphone: device, preset: config.current.voice, signal: job.controller.signal,
        onError: message => {
          if (job !== audioJob.current) return;
          mute(callOf(), 'audio');
          stopAudio();
          setError(message);
          notify(message);
        },
      });
      job.session.setPreset(config.current.voice);
      job.outgoing = await publishCharacterInput(call, 'audio', job.session.track, stillCurrent);
    } catch (problem) {
      if (stillCurrent()) {
        mute(call, 'audio');
        stopAudio();
        const message = problem.name === 'NotAllowedError' ? 'Allow microphone access to use the character voice.' :
          'Could not start the character microphone. Unmute to retry.';
        setError(message);
        throw new Error(message);
      }
    } finally { if (audioJob.current === job) setVoicePending(false); }
  }

  function markLive() {
    if (currentMode.current === 'live') return;
    changeMode('live');
  }

  async function goLive(call, video = true, audio = currentMode.current === 'rehearsal' ? audioIntent.current : call?.localAudio()) {
    if (!validCall(call, 'video')) return;
    markLive();
    const results = await Promise.allSettled([turnVideo(call, video), turnAudio(call, audio)]);
    for (const result of results) if (result.status === 'rejected') notify(result.reason.message);
  }

  async function rehearse(demo = false) {
    const call = callOf();
    if (currentMode.current !== 'rehearsal') {
      audioIntent.current = Boolean(call?.localAudio());
      changeMode('rehearsal');
      pauseClassroomCamera(call);
      mute(call, 'audio');
      stopAudio();
    }
    setError('');
    await prepareVideo(camera, demo).catch(() => {});
  }

  async function leaveStudio() {
    const call = callOf();
    if (currentMode.current === 'off') return;
    pauseClassroomCamera(call);
    mute(call, 'audio');
    stopVideo();
    stopAudio();
    setError('');
    if (call && !call.isDestroyed()) {
      setPending(true);
      try {
        await Promise.all([
          ...(validCall(call, 'video') ? [restorePhysicalInput(call, 'video', camera)] : []),
          ...(validCall(call, 'audio') ? [restorePhysicalInput(call, 'audio', microphone)] : []),
        ]);
      } catch {
        if (call === callOf()) {
          const message = 'Your camera and mic are off. Try exiting Character Studio again to restore their settings.';
          setError(message);
          notify(message);
          return;
        }
      } finally { setPending(false); }
    }
    changeMode('off');
  }

  return {
    settings, customBackground, mode, track, status, error, pending, voicePending,
    active: () => currentMode.current !== 'off',
    live: () => currentMode.current === 'live',
    markLive, goLive, rehearse, leaveStudio, turnVideo, turnAudio,
    stopVideo, stopAudio, chooseBackground, changes,
    report: setError,
    recenter() {
      const center = videoJob.current?.session?.recenter();
      if (center) changes({ center });
      else setError('Look at the camera while the character is tracking, then select Recenter.');
    },
    switchCharacter(id) {
      if (id === config.current.character) return;
      changes({ character: id });
    },
    swap() {
      if (config.current.alternate) changes({ character: config.current.alternate, alternate: config.current.character });
    },
  };
}
