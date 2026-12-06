import React, { useEffect, useRef, useState } from 'react';
import { Modal } from './components.jsx';
import { Icon } from './icons.jsx';
import { assetBase, characterImage, groupOf, groups, scenes } from './character/catalog.js';
import { voices } from './character/preferences.js';
import { createCharacterVoice, supportsVoice } from './character/voice.js';
import { CharacterEditor } from './CharacterEditor.jsx';
import { imageTypes, prepareCustomArtwork } from './character/artwork.js';
import { deleteCustomCharacter } from './character/library.js';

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
      <img src={characterImage(character)} alt={character.name} />}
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

function ConfirmCharacterRemoval({ name, working, error, cancel, remove }) {
  const panel = useRef(null);
  const keep = useRef(null);
  useEffect(() => {
    panel.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    keep.current?.focus({ preventScroll: true });
  }, []);

  return <div className="character-removal" role="group" aria-label={'Confirm deleting ' + name} ref={panel}>
    <p>Delete <strong>{name}</strong>?</p>
    {error && <p className="character-error" role="alert">{error}</p>}
    <div className="character-actions">
      <button className="btn danger" type="button" disabled={working} onClick={remove}>
        {working ? 'Deleting…' : 'Delete now'}
      </button>
      <button className="btn secondary" type="button" disabled={working} onClick={cancel} ref={keep}>Cancel</button>
    </div>
  </div>;
}

export function CharacterStudio({ studio, close, microphone = '', meeting = false, videoOn = false, onLive, useOnJoin }) {
  const { settings, track, customBackground, mode, character, characters } = studio;
  const [tab, setGroup] = useState('');
  const group = tab || groupOf(character);
  const [editor, setEditor] = useState(null);
  const [managing, setManaging] = useState(false);
  const upload = useRef(null);
  const manageHeading = useRef(null);
  const [removing, setRemoving] = useState(null);
  const [working, setWorking] = useState(false);
  const [libraryMessage, setLibraryMessage] = useState('');
  const [libraryError, setLibraryError] = useState('');
  const [advanced, setAdvanced] = useState(false);
  const live = meeting && mode === 'live' && videoOn && Boolean(track);
  const rehearsal = mode === 'rehearsal';
  const people = characters.filter(item => groupOf(item) === group);
  const personal = characters.filter(item => item.group === 'custom');
  const libraryLocked = working || studio.libraryStatus !== 'ready';
  useEffect(() => {
    if (managing && !editor) manageHeading.current?.focus();
  }, [managing, editor]);
  const lock = studio.pending || studio.voicePending;
  const change = patch => { studio.report(''); studio.changes(patch); };
  function swap() {
    const partner = characters.find(item => item.id === settings.alternate);
    if (!partner) return;
    setGroup(groupOf(partner));
    studio.swap();
  }

  async function openImage(file) {
    if (!file) return;
    setWorking(true);
    setRemoving(null);
    setLibraryError('');
    setLibraryMessage('');
    try {
      const artwork = await prepareCustomArtwork(file);
      const name = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').slice(0, 40);
      setEditor({ artwork, name });
    } catch (problem) {
      setLibraryError(problem.message || 'This image could not be opened.');
    } finally { setWorking(false); }
  }

  async function removeCharacter() {
    const { id, name } = removing;
    setGroup('custom');
    setWorking(true);
    setLibraryError('');
    try {
      await deleteCustomCharacter(id);
      studio.forgetCharacter(id);
      setRemoving(null);
      setLibraryMessage(name + ' was deleted.');
    } catch {
      setLibraryError('This character could not be deleted. Try again.');
    } finally { setWorking(false); }
  }

  function chooseRemoval(item) {
    setRemoving(item);
    setLibraryMessage('');
    setLibraryError('');
  }

  function added(id, name) {
    setEditor(null);
    setManaging(false);
    setRemoving(null);
    setGroup('custom');
    setLibraryMessage(name + ' was added to My Characters.');
    if (mode !== 'live') studio.switchCharacter(id);
  }


  return <Modal title="Mayne Character Studio" close={close} className="character-studio">
    {editor ? <CharacterEditor draft={editor} close={() => setEditor(null)} onSave={added} /> : <>
    <div className="character-library-actions" role="group" aria-label="Manage your characters">
      {managing ? <button className="btn secondary" type="button" disabled={working} onClick={() => {
        chooseRemoval(null);
        setManaging(false);
      }}>Back to studio</button> :
        <button className="btn danger" type="button" disabled={working} onClick={() => {
          chooseRemoval(null);
          setGroup('custom');
          setManaging(true);
        }}>Delete characters</button>}
      <button className="btn primary" type="button" disabled={libraryLocked} onClick={() => upload.current.click()}>
        <Icon name="image" size={16} /> Upload character
      </button>
      <input ref={upload} hidden type="file" accept={imageTypes.join(',')} aria-label="Upload character image"
        onChange={event => {
          const file = event.target.files[0];
          event.target.value = '';
          void openImage(file);
        }} />
      <button className="btn secondary" type="button" disabled={libraryLocked}
        onClick={() => { chooseRemoval(null); setEditor({}); }}>Create image</button>
    </div>
    {studio.libraryStatus === 'unavailable' && <p className="character-error" role="alert">This browser could not open your character storage.</p>}
    {!removing && libraryError && <p className="character-error" role="alert">{libraryError}</p>}
    {(libraryMessage || (working && !removing)) &&
      <p className="character-library-message" role="status">{working ? 'Working…' : libraryMessage}</p>}
    {managing ? <section className="character-manage" aria-label="Delete custom characters">
      <h3 ref={manageHeading} tabIndex={-1}>Delete custom characters</h3>
      {personal.length ? <ul className="character-manage-list">
        {personal.map(item => <li key={item.id}>
          <img src={characterImage(item, true)} alt="" loading="lazy" />
          <div><strong>{item.name}</strong><span>{item.role}</span></div>
          {removing?.id === item.id ?
            <ConfirmCharacterRemoval name={item.name} working={working} error={libraryError}
              cancel={() => chooseRemoval(null)} remove={removeCharacter} /> :
            <button type="button" className="btn danger" disabled={working}
              aria-label={'Delete ' + item.name} onClick={() => chooseRemoval(item)}>Delete</button>}
        </li>)}
      </ul> : studio.libraryStatus === 'ready' && <p>Characters you create or upload will appear here.</p>}
    </section> :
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
            onClick={() => { chooseRemoval(null); setGroup(item.id); }}>{item.name}</button>)}
        </div>
        {group === 'custom' && studio.libraryStatus === 'ready' && people.length === 0 &&
          <p>Create a portrait or upload an image to add your first character.</p>}
        {people.length > 0 && <div className="character-cast" role="group" aria-label="Choose a character">
          {people.map(item => <div className="character-cast-item" key={item.id}>
            {removing?.id === item.id ?
              <ConfirmCharacterRemoval name={item.name} working={working} error={libraryError}
                cancel={() => chooseRemoval(null)} remove={removeCharacter} /> : <>
                <button type="button" className="character-choice" aria-pressed={item.id === settings.character}
                  onClick={() => studio.switchCharacter(item.id)} title={item.name + ' · ' + item.role}>
                  <img src={characterImage(item, true)} alt="" loading="lazy" />
                  <strong>{item.name}</strong><small>{item.role}</small>
                </button>
                {item.group === 'custom' && <button type="button" className="character-delete" disabled={working}
                  aria-label={'Delete ' + item.name} onClick={() => chooseRemoval(item)}>Delete</button>}
              </>}
          </div>)}
        </div>}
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
    </div>}
    </>}
  </Modal>;
}
