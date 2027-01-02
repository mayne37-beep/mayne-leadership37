import { useEffect, useRef, useState } from 'react';
import { publishPresentation, screenTrack } from './presentation-stream.js';

// The meeting carries this as its presentation track. The camera stays independent.
export function useStudioStage({ call, enabled, frame, busy, updateLocalData, notify }) {
  const [phase, setPhase] = useState('idle');
  const active = useRef(null);
  function stop() { active.current?.abort(); }
  useEffect(() => {
    if (!enabled || !call) stop();
    return stop;
  }, [enabled, call]);
  useEffect(() => {
    function ended(event) {
      if (active.current && event.origin === location.origin && event.source === frame.current?.contentWindow &&
          event.data?.type === 'ml-feed-ended') {
        stop();
        notify('The projector stopped. Reopen the studio and try again.');
      }
    }
    window.addEventListener('message', ended);
    return () => window.removeEventListener('message', ended);
  }, [frame, notify]);

  async function start() {
    if (active.current || !enabled || !call || busy || call.localScreenVideo()) {
      notify('Stop the current presentation before presenting Response Studio.');
      return;
    }
    const controller = new AbortController();
    active.current = controller;
    setPhase('starting');
    const { signal } = controller;
    const stopped = () => controller.abort();
    let source, stream, applied = false, previous;
    function restore() {
      if (!call.isDestroyed() && call.meetingState() === 'joined-meeting') {
        updateLocalData({ presentation: previous ?? null }, call).catch(() => {});
      }
    }
    signal.addEventListener('abort', () => {
      if (active.current === controller) { active.current = null; setPhase('idle'); }
      call.off('local-screen-share-stopped', stopped);
      const track = stream?.getVideoTracks()[0];
      if (track && !call.isDestroyed() && screenTrack(call)?.id === track.id) {
        try { Promise.resolve(call.stopScreenShare()).catch(() => {}); } catch {}
      }
      source?.stop();
      stream?.getTracks().forEach(t => t.stop());
      if (applied) restore();
    }, { once:true });
    try {
      const studio = frame.current?.contentWindow;
      if (!studio?.createClassProjector) throw Error('Wait for Response Studio to finish loading.');
      source = studio.createClassProjector();
      stream = await source.begin();
      signal.throwIfAborted();
      if (call.meetingState() !== 'joined-meeting' || call.localScreenVideo()) throw Error('Check the meeting connection and try again.');
      previous = call.participants().local.userData?.presentation;
      await updateLocalData({ presentation:{ ...previous, layout:'document' } }, call);
      applied = true;
      if (signal.aborted) restore();
      signal.throwIfAborted();
      call.on('local-screen-share-stopped', stopped);
      stream.getVideoTracks()[0].addEventListener('ended', stopped, { once:true });
      await publishPresentation(call, stream, signal);
      signal.throwIfAborted();
      setPhase('live');
    } catch (error) {
      if (!signal.aborted) notify(error.message || 'Could not present the studio. Try a current desktop browser.');
      stopped();
    }
  }
  return { presenting:phase !== 'idle', phase, start, stop };
}
