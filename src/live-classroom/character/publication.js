// Install only studio-owned tracks. The call stays muted while the source changes.
export function muteCharacterInput(call, kind) {
  if (kind === 'video') call.setLocalVideo(false, { discardTrack: true });
  else call.setLocalAudio(false, { forceDiscardTrack: true });
}

export async function publishCharacterInput(call, kind, track, valid) {
  const local = kind === 'video' ? value => call.setLocalVideo(value) : value => call.setLocalAudio(value);
  if (!valid() || track.readyState !== 'live') return null;
  muteCharacterInput(call, kind);
  const outgoing = track.clone();
  try {
    await call.updateInputSettings({ [kind]: {
      settings: { customTrack: outgoing }, processor: { type: 'none' },
    } });
    if (!valid() || outgoing.readyState !== 'live') {
      if (valid()) muteCharacterInput(call, kind);
      outgoing.stop();
      return null;
    }
    local(true);
    return outgoing;
  } catch (error) {
    outgoing.stop();
    if (valid()) muteCharacterInput(call, kind);
    throw error;
  }
}

export async function restorePhysicalInput(call, kind, device) {
  muteCharacterInput(call, kind);
  await call.updateInputSettings({ [kind]: {
    settings: device ? { deviceId: { exact: device } } : {}, processor: { type: 'none' },
  } });
}
