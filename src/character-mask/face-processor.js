const workerUrl = '/assets/character-mask-worker.js?v=2';

export function supportsCharacterMasks() {
  return typeof Worker === 'function' && typeof OffscreenCanvas === 'function' &&
    typeof createImageBitmap === 'function' && typeof WebAssembly === 'object' &&
    typeof Promise.withResolvers === 'function';
}

export function createFaceProcessor() {
  const worker = new Worker(workerUrl);
  const ready = Promise.withResolvers();
  let pending;
  let closed = false;
  let failure;
  const timeout = setTimeout(() => close(new Error('Character tracking took too long to load.')), 18000);

  function close(error = new DOMException('Character tracking stopped.', 'AbortError')) {
    if (closed) return;
    closed = true;
    failure = error;
    clearTimeout(timeout);
    worker.terminate();
    ready.reject(error);
    pending?.reject(error);
    pending = undefined;
  }

  worker.onmessage = ({ data }) => {
    if (data.error) { close(new Error('Character tracking could not process the camera.')); return; }
    if (data.ready) { clearTimeout(timeout); ready.resolve(); return; }
    const request = pending;
    pending = undefined;
    if (request) request.resolve(data);
    else data.bitmap?.close();
  };
  worker.onerror = () => close(new Error('Character tracking could not start.'));

  // Only one frame can be in flight. The caller owns the returned bitmap.
  async function analyze(bitmap, timestamp, measure = false) {
    try {
      await ready.promise;
      if (closed) throw failure;
      if (pending) throw new Error('Character tracking is still analyzing the previous frame.');
      const request = Promise.withResolvers();
      pending = request;
      try { worker.postMessage({ bitmap, timestamp, measure }, [bitmap]); }
      catch (error) { close(error); }
      return await request.promise;
    } catch (error) {
      bitmap.close();
      throw error;
    }
  }

  return { initialized: ready.promise, analyze, close };
}
