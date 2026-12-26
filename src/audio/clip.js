/**
 * Short recordings from public/audio, played through the same AudioContext as the clicks (already unlocked by touch).
 * Bus: `clip:load` { name } fetches ahead, `clip:play` { name }, `clip:stop`. Leaving the device or muting stops it.
 * @param {{ bus: any, getContext: () => AudioContext | null, isMuted: () => boolean }} opts
 */
export function createClips({ bus, getContext, isMuted }) {
  /** @type {Map<string, Promise<AudioBuffer>>} */
  const buffers = new Map();
  let source = null;
  let turn = 0;

  function load(name) {
    if (!buffers.has(name)) {
      const ready = fetch(`${import.meta.env.BASE_URL}audio/${name}.mp3`)
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`HTTP ${r.status}`))))
        // The callback form: older Safari has no promise here.
        .then((data) => new Promise((ok, no) => { getContext().decodeAudioData(data, ok, no); }));
      ready.catch((err) => {
        buffers.delete(name); // try again next time
        console.warn('[audio] clip failed:', err);
      });
      buffers.set(name, ready);
    }
    return buffers.get(name);
  }

  function stop() {
    turn += 1;
    try { source?.stop(); } catch { /* already over */ }
    source = null;
  }

  async function play(name) {
    stop();
    const ctx = getContext();
    if (!ctx || isMuted()) return;
    const mine = turn;
    const buffer = await load(name).catch(() => null);
    if (!buffer || mine !== turn || isMuted() || ctx.state !== 'running') return;
    source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.start();
  }

  const offs = [
    bus.on('clip:load', ({ name }) => { if (getContext()) load(name).catch(() => {}); }),
    bus.on('clip:play', ({ name }) => play(name)),
    bus.on('clip:stop', stop),
    bus.on('device:change', stop),
    bus.on('sound:change', (detail) => { if (detail?.muted) stop(); }),
  ];

  return {
    dispose() {
      stop();
      offs.forEach((off) => off());
    },
  };
}
