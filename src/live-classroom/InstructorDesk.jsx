import { useStudioStage } from './use-stage.js';
import React, { useEffect, useRef, useState } from 'react';
import { activityPath } from './shared.js';

const studioURL = '/word-cloud-studio.html?instructor-desk=1';
const desks = { build: 'Build', run: 'Facilitate', lab: 'Workshops', review: 'Review' };

export function useInstructorDesk({ enabled, activity, publish, closePanels, sharing: screenActive, call, updateLocalData, notify, canPresent, occupied }) {

  const auto = useRef(new URLSearchParams(location.search).get('command') === '1');
  const [opened, setOpened] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [focus, setFocus] = useState(false);
  const [info, setInfo] = useState(null);
  const [slow, setSlow] = useState(false);
  const [version, setVersion] = useState(0);
  const frame = useRef(null);
  const pending = useRef('');
  const lastPing = useRef(0);
  const stage = useStudioStage({call, enabled:enabled && canPresent, frame, busy:occupied, updateLocalData, notify});
  const sharing = screenActive && !stage.presenting;
  const visible = enabled && opened && !sharing;

  function tell(action) {
    frame.current?.contentWindow?.postMessage({ type: 'ml-desk-action', action }, location.origin);
  }
  function open(desk) {
    if (!enabled || sharing) return;
    closePanels();
    setMounted(true);
    setOpened(true);
    pending.current = desk || '';
    if (frame.current && info && desk) {
      tell(desk);
      pending.current = '';
    }
  }
  useEffect(() => {
    if (enabled && auto.current && !sharing) { auto.current = false; open(); }
    if (sharing) setOpened(false);
    if (!enabled) { setInfo(null); setMounted(false); setOpened(false); pending.current = ''; }
  }, [enabled, sharing]);
  useEffect(() => {
    if (!enabled || !mounted) return;
    lastPing.current = Date.now();
    function receive(event) {
      if (!frame.current || event.source !== frame.current.contentWindow || event.origin !== location.origin) return;
      const m = event.data;
      if (m?.type !== 'ml-desk-status' || !Object.hasOwn(desks, m.desk)) return;
      const code = typeof m.code === 'string' && /^\d{6,7}$/.test(m.code) && ['open','paused'].includes(m.status) ? m.code : '';
      const next = { code, desk:m.desk, freeze:m.freeze===true, blackout:m.blackout===true, status:code ? m.status : '', detail:String(m.detail || '').slice(0,100) };
      lastPing.current = Date.now();
      setSlow(false);
      setInfo(old => JSON.stringify(old) === JSON.stringify(next) ? old : next);
      if (pending.current) { tell(pending.current); pending.current = ''; }
    }
    window.addEventListener('message', receive);
    const check = setInterval(() => {
      if (document.hidden) return;
      if (Date.now() - lastPing.current > 12000) setSlow(true);
      tell('status');
    }, 3000);
    tell('status');
    return () => { clearInterval(check); window.removeEventListener('message',receive); };
  }, [enabled, mounted, version]);

  const code = !slow && info?.code;
  const sent = code && activityPath(code,location.origin) === activity;
  function share() {
    if (!code || !enabled || Date.now() - lastPing.current > 12000) { tell('status'); return; }
    if (activity && !sent && !window.confirm('Replace the activity currently shared with this class?')) return;
    publish(code);
  }
  const status = slow ? 'Studio disconnected' : !mounted ? 'Meeting' : !info ? 'Connecting…' :
    code ? (sent ? 'Shared' : info.status === 'paused' ? 'Paused' : 'Ready') + ' · ' + code + (sent && info.status === 'paused' ? ' · Paused' : '') :
      activity ? 'Activity shared' : 'Studio ready';
  return {
    visible, focus, open, presenting:stage.presenting, stop:stage.stop,
    bar: enabled && <div className={'instructor-bar' + (stage.presenting ? ' on-air' : '')} role="region" aria-label="Instructor command center">
      <div className="instructor-state"><strong role="status">{stage.presenting ? (stage.phase === 'starting' ? 'Connecting…' : info?.blackout ? 'Blacked out' : info?.freeze ? 'Frozen' : 'On air') : 'Command center'}</strong>
        <span className={sent ? 'sent' : ''}>{status}</span>
      </div>
      {sharing ? <span className="instructor-help">Screen sharing is on. Stop sharing to open private controls.</span> :
        <div className="instructor-actions">
          <button className="desk-main" type="button" onClick={() => visible ? setOpened(false) : open()} aria-expanded={visible}>
            {visible ? (stage.presenting ? 'Class view' : 'Back to meeting') : mounted ? 'Resume studio' : 'Response Studio'}</button>
          {!visible && !stage.presenting && <><button type="button" onClick={() => open('lab')}>Workshops</button>
            <button type="button" onClick={() => open('review')}>Review</button></>}
          {visible && <button type="button" className="desk-layout" onClick={() => setFocus(!focus)} aria-pressed={focus}>
            {focus ? 'Show room' : 'Expand studio'}</button>}
          {stage.presenting ? <>
            <button type="button" className="desk-stop" onClick={stage.stop}>{stage.phase === 'starting' ? 'Cancel' : 'Stop presenting'}</button>
            <button type="button" disabled={info?.blackout} aria-pressed={!!info?.freeze} onClick={() => tell('freeze')}>{info?.freeze ? 'Unfreeze' : 'Freeze'}</button>
            <button type="button" aria-pressed={!!info?.blackout} onClick={() => tell('blackout')}>{info?.blackout ? 'Restore' : 'Blackout'}</button>
          </> : visible && canPresent && info && !slow &&
            <button type="button" className="desk-present" disabled={occupied} onClick={stage.start}
              title={occupied ? 'Stop the current presentation first' : 'Send the audience slide to the meeting stage without sharing your desktop'}>Present to Classroom</button>}
          {visible && !slow && info && !code && !stage.presenting && <button type="button" onClick={() => tell('session')}>Session & QR</button>}
          {visible && code && !sent && <button type="button" className="desk-share" title="Send the response form to participants" onClick={share}>Share with class</button>}
          {visible && activity && <button type="button" onClick={() => publish('')} title="Remove the student link from this meeting. The response session stays open.">Remove activity</button>}
          {slow && visible && <button type="button" onClick={() => {
            if (!window.confirm('Reload the studio from its last saved draft? Unsaved changes may be lost.')) return;
            stage.stop(); setSlow(false); setInfo(null); setVersion(v => v+1);
          }}>Reload studio</button>}
        </div>}
      {!sharing && <span className="instructor-help">{slow ? 'Check your connection.' : info?.detail || (visible ? 'Only the student link is shared.' : 'Slides, workshops and reports')}</span>}
    </div>,
    pane: enabled && mounted && <section hidden={!visible && !stage.presenting} inert={!visible} className={'instructor-pane' + (!visible && stage.presenting ? ' running-offstage' : '')} aria-label="Private response controls">
      <iframe ref={frame} key={version} src={studioURL} onLoad={() => tell('status')} title="Instructor Response Studio" allowFullScreen />
    </section>
  };
}
