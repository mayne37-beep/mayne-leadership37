import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { loadCharacterBackground, saveCharacterBackground } from './character/background.js';
import { findCharacter, loadCharacterPreferences, normalizeCharacterPreferences, saveCharacterPreferences } from './character/preferences.js';
import { characters } from './character/catalog.js';
import { characterLibrarySnapshot, loadCharacterLibrary, subscribeCharacterLibrary } from './character/library.js';
import { muteCharacterInput, publishCharacterInput, restorePhysicalInput } from './character/publication.js';
import { createCharacterVoice } from './character/voice.js';
import { participantCanSend } from './meeting-roles.js';

const loadRuntime = () => import('/assets/live-classroom-character-session.js?v=2');

function releaseOutgoing(job, muted) {
  const track = job?.outgoing;
  if (!track) return;
  job.outgoing = null;
  track.enabled = false;
  if (muted) muted.catch(() => {}).then(() => track.stop());
  else track.stop();
}

function dispose(job, muted) {
  releaseOutgoing(job, muted);
  job?.controller.abort();
  job?.session?.stop();
}

export function useCharacterStudio({ callRef, camera = '', microphone = '', onDetachCamera, onReleaseCamera, notify = () => {} } = {}) {
  const [settings, setSettings] = useState(loadCharacterPreferences);
  const library = useSyncExternalStore(subscribeCharacterLibrary, characterLibrarySnapshot);
  const selected = findCharacter(settings.character, library.characters);
  const alternate = findCharacter(settings.alternate, library.characters);
  const activeAlternate = alternate.id === settings.alternate && alternate.id !== selected.id ? alternate.id : '';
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

  function stopVideo(muted) {
    const previous = videoJob.current;
    videoJob.current = null;
    dispose(previous, muted);
    setTrack(null);
    setPending(false);
    setStatus('');
  }

  function stopAudio(muted) {
    const previous = audioJob.current;
    audioJob.current = null;
    dispose(previous, muted);
    setVoicePending(false);
  }

  useEffect(() => () => {
    dispose(videoJob.current);
    dispose(audioJob.current);
    videoJob.current = null;
    audioJob.current = null;
  }, []);

  function configureSession() {
    const current = config.current;
    const actor = findCharacter(current.character, characterLibrarySnapshot().characters);
    return videoJob.current?.session?.configure(current, custom.current, actor);
  }

  useEffect(() => { void loadCharacterLibrary(); }, []);
  useEffect(() => {
    configureSession()?.catch(() => setError('This character or background could not be opened.'));
  }, [library]);

  function changes(patch) {
    const next = normalizeCharacterPreferences({ ...config.current, ...patch });
    config.current = next;
    setSettings(next);
    saveCharacterPreferences(next);
    configureSession()?.catch(() => setError('This character or background could not be opened.'));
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
    if (!call || call !== callOf() || call.isDestroyed()) return Promise.resolve();
    return muteCharacterInput(call, kind);
  }

  function pauseClassroomCamera(call) {
    onDetachCamera?.();
    return mute(call, 'video').finally(() => {
      if (currentMode.current !== 'off') onReleaseCamera?.();
    });
  }

  async function prepareVideo(device, demo = false) {
    stopVideo();
    const job = { controller: new AbortController(), device, demo };
    videoJob.current = job;
    setPending(true);
    setStatus(demo ? 'Preparing sample animation…' : 'Starting the camera and motion tracking…');
    const { signal } = job.controller;
    try {
      const [runtime, cast] = await Promise.all([loadRuntime(), loadCharacterLibrary()]);
      signal.throwIfAborted();
      job.session = await runtime.createCharacterSession({
        preferences: config.current, actor: findCharacter(config.current.character, cast.characters), camera: device, customBackground: custom.current, signal, demo,
        onStatus: message => { if (videoJob.current === job) setStatus(message); },
        onError: message => {
          if (videoJob.current !== job) return;
          const muted = currentMode.current === 'live' ? pauseClassroomCamera(callOf()).catch(() => {}) : null;
          stopVideo(muted);
          setError(message);
          notify(message);
        },
      });
      signal.throwIfAborted();
      await configureSession();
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
    const muted = pauseClassroomCamera(call);
    const previous = videoJob.current;
    releaseOutgoing(previous, muted);
    if (!enabled) { stopVideo(muted); return muted; }
    setError('');
    setPending(true);
    let job;
    const canPublish = () => currentMode.current === 'live' && validCall(call, 'video');
    const stillCurrent = () => canPublish() && job === videoJob.current;
    try {
      await muted;
      if (!canPublish()) return;
      // Reuse the animation when moving from rehearsal or between breakout rooms.
      job = previous?.device === device && !previous?.demo && previous?.session?.track.readyState === 'live'
        ? previous : await prepareVideo(device);
      if (!job || !stillCurrent()) return;
      setPending(true);
      job.outgoing = await publishCharacterInput(call, 'video', job.session.track, stillCurrent);
    } catch (problem) {
      if (canPublish()) {
        const message = problem.message || 'The classroom could not receive the animated camera. Turn Camera on to retry.';
        setError(message);
        throw new Error(message);
      }
    } finally {
      if (!job || job === videoJob.current) setPending(false);
    }
  }

  async function turnAudio(call, enabled, device = microphone) {
    if (currentMode.current !== 'live') return;
    if (enabled && !validCall(call, 'audio')) return;
    const muted = mute(call, 'audio');
    const previous = audioJob.current;
    releaseOutgoing(previous, muted);
    if (!enabled) { stopAudio(muted); return muted; }
    if (previous?.device !== device || previous?.session?.track.readyState !== 'live') stopAudio(muted);
    const job = audioJob.current ?? { controller: new AbortController(), device };
    audioJob.current = job;
    const stillCurrent = () => currentMode.current === 'live' && job === audioJob.current && validCall(call, 'audio');
    setVoicePending(true);
    try {
      const audio = job.session ?? createCharacterVoice({
        microphone: device, preset: config.current.voice, signal: job.controller.signal, beforeCapture: muted,
        onError: message => {
          if (job !== audioJob.current) return;
          const silence = mute(callOf(), 'audio').catch(() => {});
          stopAudio(silence);
          setError(message);
          notify(message);
        },
      });
      [job.session] = await Promise.all([audio, muted]);
      job.session.setPreset(config.current.voice);
      job.outgoing = await publishCharacterInput(call, 'audio', job.session.track, stillCurrent);
    } catch (problem) {
      if (stillCurrent()) {
        const silence = mute(call, 'audio').catch(() => {});
        stopAudio(silence);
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
      const videoMuted = pauseClassroomCamera(call);
      const audioMuted = mute(call, 'audio');
      stopVideo(videoMuted);
      stopAudio(audioMuted);
      setPending(true);
      try { await Promise.all([videoMuted, audioMuted]); }
      catch (problem) { setError(problem.message); setPending(false); return; }
      if (currentMode.current !== 'rehearsal') return;
    }
    setError('');
    await prepareVideo(camera, demo).catch(() => {});
  }

  async function leaveStudio() {
    const call = callOf();
    if (currentMode.current === 'off') return;
    const videoMuted = pauseClassroomCamera(call);
    const audioMuted = mute(call, 'audio');
    stopVideo(videoMuted);
    stopAudio(audioMuted);
    setError('');
    setPending(true);
    try {
      await Promise.all([videoMuted, audioMuted]);
      if (call && !call.isDestroyed()) {
        await Promise.all([
          ...(validCall(call, 'video') ? [restorePhysicalInput(call, 'video', camera)] : []),
          ...(validCall(call, 'audio') ? [restorePhysicalInput(call, 'audio', microphone)] : []),
        ]);
      }
    } catch {
      if (call === callOf()) {
        const message = 'Try exiting Character Studio again to restore the camera and microphone settings.';
        setError(message);
        notify(message);
        return;
      }
    } finally { setPending(false); }
    changeMode('off');
  }

  return {
    settings: { ...settings, character: selected.id, alternate: activeAlternate },
    character: selected, characters: [...characters, ...library.characters], libraryStatus: library.status,
    customBackground, mode, track, status, error, pending, voicePending,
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
    forgetCharacter(id) {
      const current = config.current;
      if (current.character !== id && current.alternate !== id) return;
      changes({
        character: current.character === id ? findCharacter().id : current.character,
        alternate: current.alternate === id ? '' : current.alternate,
      });
    },
    switchCharacter(id) {
      if (id === config.current.character) return;
      changes({ character: id });
    },
    swap() {
      if (activeAlternate) changes({ character: activeAlternate, alternate: selected.id });
    },
  };
}
