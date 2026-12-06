const wait = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));

export async function muteCharacterInput(call, kind) {
  const status = kind === 'video' ? () => call.localVideo() : () => call.localAudio();
  const current = call.participants().local?.tracks?.[kind];
  // Silence the current source now and give Daily time to acknowledge the mute
  // before stopping an owned track or changing its source.
  for (const track of new Set([current?.track, current?.persistentTrack])) {
    if (track?.readyState === 'live') track.enabled = false;
  }
  if (kind === 'video') call.setLocalVideo(false, { discardTrack: true });
  else call.setLocalAudio(false, { forceDiscardTrack: true });
  const deadline = performance.now() + 2500;
  while (!call.isDestroyed() && status()) {
    if (performance.now() >= deadline) throw new Error('The classroom could not confirm that your ' +
      (kind === 'video' ? 'camera' : 'microphone') + ' is muted.');
    await wait(35);
  }
}

export async function publishCharacterInput(call, kind, track, valid) {
  const local = kind === 'video' ? value => call.setLocalVideo(value) : value => call.setLocalAudio(value);
  if (!valid() || track.readyState !== 'live') return null;
  await muteCharacterInput(call, kind);
  if (!valid() || track.readyState !== 'live') return null;
  const outgoing = track.clone();
  try {
    await call.updateInputSettings({ [kind]: {
      settings: { customTrack: outgoing }, processor: { type: 'none' },
    } });
    if (!valid() || outgoing.readyState !== 'live') {
      if (valid()) await muteCharacterInput(call, kind).catch(() => {});
      outgoing.stop();
      return null;
    }
    local(true);
    return outgoing;
  } catch (error) {
    if (valid()) await muteCharacterInput(call, kind).catch(() => {});
    outgoing.stop();
    throw error;
  }
}

export async function restorePhysicalInput(call, kind, device) {
  await muteCharacterInput(call, kind);
  if (call.isDestroyed()) return;
  await call.updateInputSettings({ [kind]: {
    settings: device ? { deviceId: { exact: device } } : {}, processor: { type: 'none' },
  } });
}
