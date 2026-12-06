import React, { useEffect, useState } from 'react';
import { cleanText } from './shared.js';
import { drawnPoints, drawCustomArtwork, portraitDefaults, portraitOptions, portraitRig, portraitSource, uploadPoints } from './character/artwork.js';
import { saveCustomCharacter } from './character/library.js';

const featureNames = ['Left eye', 'Right eye', 'Mouth'];
const mark = value => Math.min(.986, Math.max(.014, value));

function FaceFit({ source, artwork, points, change }) {
  const [active, setActive] = useState(0);
  const width = Math.round(345 * artwork.width / artwork.height);
  function setPosition(x, y) {
    change(points.map((point, index) => index === active ? [mark(x), mark(y)] : point));
  }

  return <>
    <div className="character-fit" style={{ width: 'min(100%, ' + width + 'px)' }}>
      <img src={source} alt="Uploaded portrait" draggable="false" />
      <button className="character-fit-target" type="button" aria-label={'Place ' + featureNames[active].toLowerCase() + ' marker'}
        onClick={event => {
          if (event.detail === 0) return;
          const area = event.currentTarget.getBoundingClientRect();
          setPosition((event.clientX - area.left) / area.width, (event.clientY - area.top) / area.height);
          setActive(Math.min(active + 1, 2));
        }}
        onKeyDown={event => {
          const steps = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
          const step = steps[event.key];
          if (!step) return;
          event.preventDefault();
          const [x, y] = points[active];
          setPosition(x + step[0] * .006, y + step[1] * .006);
        }}>
        {points.map(([x, y], i) => <span key={featureNames[i]} className="character-fit-marker" data-current={i === active}
          style={{ left: x * 100 + '%', top: y * 100 + '%' }} aria-hidden="true">{i + 1}</span>)}
      </button>
    </div>
    <div className="character-fit-choices" role="group" aria-label="Face markers">
      {featureNames.map((name, i) => <button key={name} type="button" className="btn secondary" aria-pressed={active === i}
        onClick={() => setActive(i)}>{i + 1} {name}</button>)}
    </div>
  </>;
}

export function CharacterEditor({ draft, close, onSave }) {
  const upload = Boolean(draft.artwork);
  const [name, setName] = useState(draft.name ?? '');
  const [role, setRole] = useState('');
  const [appearance, setAppearance] = useState(portraitDefaults);
  const [points, setPoints] = useState(uploadPoints);
  const [uploadedImage, setUploadedImage] = useState('');
  const [error, setError] = useState('');
  const [working, setWorking] = useState(false);

  useEffect(() => {
    if (!draft.artwork) return;
    const url = URL.createObjectURL(draft.artwork.image);
    setUploadedImage(url);
    return () => URL.revokeObjectURL(url);
  }, [draft.artwork]);

  async function perform(download) {
    setWorking(true);
    setError('');
    try {
      const art = draft.artwork ?? await drawCustomArtwork(appearance);
      if (download) {
        const link = document.createElement('a');
        const url = URL.createObjectURL(art.image);
        link.href = url;
        link.download = (cleanText(name, 40).replace(/[^\p{L}\p{N}-]+/gu, '-') || 'character-portrait') + '.png';
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
        return;
      }
      const displayName = cleanText(name, 40);
      if (!displayName) throw new Error('Enter a character name.');
      const id = await saveCustomCharacter({
        name: displayName, role: cleanText(role, 44) || 'Role-play character', image: art.image,
        rig: portraitRig(upload ? points : drawnPoints, art),
      });
      onSave(id, displayName);
    } catch (problem) {
      setError(problem?.name === 'QuotaExceededError' ? 'Browser storage is full. Remove an unused character and try again.' :
        problem?.message || 'Could not save this character.');
    } finally { setWorking(false); }
  }

  return <form className="character-editor" onSubmit={event => { event.preventDefault(); void perform(false); }}>
    <div className="character-editor-art">
      <h3>{upload ? 'Align the face' : 'Design a portrait'}</h3>
      {upload ? <>
        <p>Place the numbered markers on the two eyes and mouth. After choosing a marker, click the image or move it with the arrow keys.</p>
        {uploadedImage && <FaceFit source={uploadedImage} artwork={draft.artwork} points={points} change={setPoints} />}
        <p>Transparent PNG and WebP images let the classroom background show around the character.</p>
      </> : <div className="character-portrait-art"><img src={portraitSource(appearance)} alt="Custom character portrait" /></div>}
    </div>
    <div className="character-editor-fields">
      <div className="character-editor-names">
        <label className="field">Character name<input required maxLength={40} value={name}
          onChange={event => setName(event.target.value)} /></label>
        <label className="field">Role <span className="subtle">(optional)</span><input maxLength={44} value={role}
          aria-label="Character role" onChange={event => setRole(event.target.value)} /></label>
      </div>
      {!upload && <div className="character-editor-options">
        {portraitOptions.map(({ field, label, values }) => <label className="field" key={field}>{label}
          <select aria-label={label} value={appearance[field]}
            onChange={event => setAppearance({ ...appearance, [field]: event.target.value })}>
            {values.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
          </select>
        </label>)}
      </div>}
      {error && <p className="character-error" role="alert">{error}</p>}
      <div className="character-actions">
        <button type="submit" className="btn primary" disabled={working}>{working ? 'Working…' : 'Add character'}</button>
        {!upload && <button type="button" className="btn secondary" disabled={working} onClick={() => perform(true)}>Download PNG</button>}
        <button type="button" className="btn secondary" disabled={working} onClick={close}>Back to studio</button>
      </div>
    </div>
  </form>;
}
