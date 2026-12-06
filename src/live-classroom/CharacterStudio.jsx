import React, { useEffect, useRef, useState } from 'react';
import { Modal } from './components.jsx';
import { Icon } from './icons.jsx';
import { assetBase, characters, groupOf, groups, scenes } from './character/catalog.js';
import { findCharacter, voices } from './character/preferences.js';
import { createCharacterVoice, supportsVoice } from './character/voice.js';

function CharacterPreview({ track, mirror, character, scene, background }) {
  const node = useRef(null);
  useEffect(() => {
    if (!track || !node.current) return;
    const video = node.current;
    video.srcObject = new MediaStream([track]);
    video.play().catch(() => {});
    return () => { video.srcObject = null; };
  }, [track]);
  const photo = scene === 'custom' ? background : scenes.find(item => item.key === scene)?.src;
  const backdrop = photo ? { backgroundImage: 'url("' + (scene === 'custom' ? photo : assetBase + photo) + '")' } : {};
  return <div className="character-preview" data-scene={scene} style={backdrop}>
    {track ? <video ref={node} className={mirror ? 'mirrored' : ''} autoPlay muted playsInline aria-label="Animated character preview" /> :
      <img src={assetBase + character.src} alt={character.name} />}
  </div>;
}

function VoiceTest({ microphone, preset, report, disabled }) {
  const [phase, setPhase] = useState('');
  const [url, setUrl] = useState('');
  const active = useRef(null);
  const playback = useRef('');
  useEffect(() => () => {
    const previous = active.current;
    active.current = null;
    previous?.abort();
    if (playback.current) URL.revokeObjectURL(playback.current);
  }, []);

  async function record() {
    const operation = new AbortController();
    active.current = operation;
    const { signal } = operation;
    if (playback.current) URL.revokeObjectURL(playback.current);
    playback.current = '';
    setUrl('');
    setPhase('Preparing microphone…');
    try {
      const voice = await createCharacterVoice({ microphone, preset, signal, onError: message => {
        if (!signal.aborted) report(message);
        operation.abort();
      } });
      signal.throwIfAborted();
      const recorder = new MediaRecorder(new MediaStream([voice.track]));
      const chunks = [];
      recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      const sample = new Promise((resolve, reject) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: recorder.mimeType }));
        recorder.onerror = () => reject(new Error('Could not record the voice sample.'));
        signal.addEventListener('abort', () => reject(signal.reason), { once: true });
      });
      recorder.start();
      setPhase('Recording for 4 seconds. Speak now.');
      const timer = setTimeout(() => { if (recorder.state === 'recording') recorder.stop(); }, 4000);
      try {
        const audio = await sample;
        signal.throwIfAborted();
        if (!audio.size) throw new Error('No voice sample was recorded.');
        playback.current = URL.createObjectURL(audio);
        setUrl(playback.current);
      } finally { clearTimeout(timer); }
    } catch (problem) {
      if (!signal.aborted) report(problem.name === 'NotAllowedError' ?
        'Allow microphone access to record a private voice sample.' : problem.message);
    } finally {
      operation.abort();
      if (active.current === operation) setPhase('');
    }
  }

  if (!supportsVoice() || typeof MediaRecorder !== 'function') return null;
  return <div className="character-voice-test">
    <button type="button" className="btn secondary" disabled={disabled || Boolean(phase)}
      onClick={record}>Record voice sample</button>
    {phase && <p role="status">{phase}</p>}
    {url && <audio controls src={url} aria-label="Private voice sample" />}
  </div>;
}

export function CharacterStudio({ studio, close, microphone = '', meeting = false, videoOn = false, onLive, useOnJoin }) {
  const { settings, track, customBackground, mode } = studio;
  const character = findCharacter(settings.character);
  const [group, setGroup] = useState(() => groupOf(character));
  const [advanced, setAdvanced] = useState(false);
  const live = meeting && mode === 'live' && videoOn && Boolean(track);
  const rehearsal = mode === 'rehearsal';
  const people = characters.filter(item => groupOf(item) === group);
  const lock = studio.pending || studio.voicePending;
  const change = patch => { studio.report(''); studio.changes(patch); };
  function swap() {
    setGroup(groupOf(findCharacter(settings.alternate)));
    studio.swap();
  }

  return <Modal title="Mayne Character Studio" close={close} className="character-studio">
    <div className="character-studio-layout">
      <section className="character-stage" aria-label="Character preview and sharing">
        <CharacterPreview track={track} mirror={settings.mirror} character={character} scene={settings.scene} background={customBackground} />
        <div className="character-stage-line">
          <strong>{character.name}</strong>
          <span className={live ? 'character-indicator live' : 'character-indicator'}>
            {live ? 'Live in classroom' : mode === 'live' ? 'Character camera off' : rehearsal ? 'Private rehearsal' : 'Preview'}
          </span>
        </div>
        <p className="character-status" role="status">{studio.status || (mode === 'live' ? 'Use the classroom camera and microphone controls.' :
          rehearsal ? 'Start your camera to rehearse.' : meeting ? 'Start a private rehearsal or go live as this character.' :
            'Start your camera to rehearse privately.')}</p>
        {studio.error && <p className="character-error" role="alert">{studio.error}</p>}
        <div className="character-actions">
          {mode !== 'live' && <button type="button" className="btn secondary" disabled={lock}
            onClick={() => studio.rehearse(false)}>{track && rehearsal && studio.status !== 'Sample animation' ? 'Restart rehearsal' : 'Start private rehearsal'}</button>}
          {mode !== 'live' && <button type="button" className="btn secondary" disabled={lock}
            onClick={() => studio.rehearse(true)}>See sample motion</button>}
          {meeting && mode !== 'live' && <button type="button" className="btn primary" disabled={lock}
            onClick={onLive}>Go live as character</button>}
          {meeting && mode === 'live' && !videoOn && <button type="button" className="btn primary" disabled={lock}
            onClick={onLive}>Turn character camera on</button>}
          {meeting && mode === 'live' && <button type="button" className="btn secondary" disabled={lock}
            onClick={() => studio.rehearse(false)}>Rehearse privately</button>}
          {meeting && mode !== 'off' && <button type="button" className="btn secondary" disabled={lock}
            onClick={() => studio.leaveStudio()}>Exit character mode</button>}
          {useOnJoin && <button type="button" className="btn primary" disabled={lock} onClick={useOnJoin}>
            Use character when joining</button>}
        </div>
        {rehearsal && <VoiceTest microphone={microphone} preset={settings.voice} report={studio.report} disabled={lock} />}
      </section>
      <section className="character-config" aria-label="Character Studio settings">
        <div className="character-categories" role="group" aria-label="Character library">
          {groups.map(item => <button key={item.id} type="button" aria-pressed={group === item.id}
            onClick={() => setGroup(item.id)}>{item.name}</button>)}
        </div>
        <div className="character-cast" role="group" aria-label="Choose a character">
          {people.map(item => <button type="button" key={item.id} className="character-choice"
            aria-pressed={item.id === settings.character} onClick={() => studio.switchCharacter(item.id)}
            title={item.name + ' · ' + item.role}>
            <img src={assetBase + item.thumb} alt="" loading="lazy" />
            <strong>{item.name}</strong><small>{item.role}</small>
          </button>)}
        </div>
        <div className="character-options">
          <label className="field">Background<select aria-label="Background" value={settings.scene === 'custom' && !customBackground ? 'studio' : settings.scene}
            onChange={event => change({ scene: event.target.value })}>
            {scenes.map(item => <option key={item.key} value={item.key}>{item.name}</option>)}
            {customBackground && <option value="custom">My background</option>}
          </select></label>
          <label className="field">Voice<select aria-label="Voice" value={settings.voice} onChange={event => change({ voice: event.target.value })}>
            {voices.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select></label>
          <label className="field">Quick-switch partner<select aria-label="Quick-switch partner" value={settings.alternate === settings.character ? '' : settings.alternate}
            onChange={event => change({ alternate: event.target.value })}>
            <option value="">Choose another character</option>
            {characters.filter(item => item.id !== settings.character).map(item => <option key={item.id} value={item.id}>
              {item.name + ' (' + groups.find(entry => entry.id === groupOf(item)).name + (item.group === 'waist' ? ', waist up' : '') + ')'}
            </option>)}
          </select></label>
          <div className="character-options-buttons">
            <button type="button" className="btn secondary" onClick={swap}
              disabled={!settings.alternate || settings.alternate === settings.character}>Switch characters</button>
            <label className="btn secondary character-upload"><Icon name="image" size={16} /> Upload background
              <input type="file" accept="image/png,image/jpeg,image/webp" aria-label="Upload character background"
                onChange={event => { const file = event.target.files[0]; if (file) studio.chooseBackground(file); event.target.value = ''; }} />
            </label>
          </div>
        </div>
        <button className="character-advanced" type="button" onClick={() => setAdvanced(!advanced)}
          aria-expanded={advanced}>Motion and framing <span aria-hidden="true">{advanced ? '−' : '+'}</span></button>
        {advanced && <div className="character-tuning">
          <label><input type="checkbox" checked={settings.hands} onChange={event => change({ hands: event.target.checked })} /> Track arms and hands</label>
          <label><input type="checkbox" checked={settings.mirror} onChange={event => change({ mirror: event.target.checked })} /> Mirror my preview</label>
          <label className="field">Expression strength
            <input type="range" min=".6" max="1.5" step=".05" value={settings.strength} onChange={event => change({ strength: Number(event.target.value) })} />
          </label>
          <label className="field">Framing
            <input type="range" min=".83" max="1.24" step=".01" value={settings.framing} onChange={event => change({ framing: Number(event.target.value) })} />
          </label>
          <button type="button" className="btn secondary" disabled={!track || lock} onClick={studio.recenter}>Recenter</button>
          <button type="button" className="btn secondary" disabled={!settings.center} onClick={() => change({ center: null })}>Use automatic centering</button>
        </div>}
      </section>
    </div>
  </Modal>;
}
