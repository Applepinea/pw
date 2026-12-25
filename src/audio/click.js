/**
 * Synthesized iPod click-wheel sound using WebAudio (zero audio files).
 * Unlocks AudioContext on the first user gesture for iOS Safari compatibility.
 */

const MUTE_KEY = 'pw.muted';

function readStoredMuted() {
  try {
    return window.localStorage.getItem(MUTE_KEY) === 'true';
  } catch {
    return false;
  }
}

/**
 * Create the WebAudio click controller bound to the event bus.
 * @param {{ bus: import('../core/bus.js').EventBus, initialMuted?: boolean }} opts
 */
export function createClickAudio({ bus, initialMuted } = {}) {
  let muted = typeof initialMuted === 'boolean' ? initialMuted : readStoredMuted();
  /** @type {AudioContext | null} */
  let audioCtx = null;
  /** @type {AudioBuffer | null} */
  let noiseBuf = null;
  let unlocked = false;
  let disposed = false;

  function ensureContext() {
    if (audioCtx || typeof window === 'undefined') return audioCtx;
    const Ctor = window.AudioContext || /** @type {any} */ (window).webkitAudioContext;
    if (!Ctor) return null;
    try {
      audioCtx = new Ctor();
      const len = Math.max(1, Math.floor(audioCtx.sampleRate * 0.025));
      noiseBuf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i += 1) {
        // Exponentially decaying white noise gives a crisp mechanical tick
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.22));
      }
    } catch (err) {
      console.warn('[audio] WebAudio unavailable:', err);
      audioCtx = null;
    }
    return audioCtx;
  }

  function unlock() {
    if (disposed || unlocked) return;
    const ctx = ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    unlocked = true;
  }

  function play() {
    if (disposed || muted) return;
    const ctx = ensureContext();
    if (!ctx || !noiseBuf) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    try {
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(2600, now);
      filter.Q.setValueAtTime(2.4, now);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.32, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.024);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(now);
      src.stop(now + 0.025);
    } catch (err) {
      console.warn('[audio] click playback failed:', err);
    }
  }

  const onGesture = () => unlock();
  if (typeof window !== 'undefined') {
    window.addEventListener('pointerdown', onGesture, { once: true, passive: true });
    window.addEventListener('touchstart', onGesture, { once: true, passive: true });
    window.addEventListener('keydown', onGesture, { once: true, passive: true });
  }

  const offStep = bus?.on('wheel:step', () => play()) || (() => {});
  const offSound = bus?.on('sound:change', (detail) => {
    if (typeof detail?.muted === 'boolean') muted = detail.muted;
  }) || (() => {});

  function dispose() {
    if (disposed) return;
    disposed = true;
    offStep();
    offSound();
    if (typeof window !== 'undefined') {
      window.removeEventListener('pointerdown', onGesture);
      window.removeEventListener('touchstart', onGesture);
      window.removeEventListener('keydown', onGesture);
    }
    if (audioCtx) {
      audioCtx.close().catch(() => {});
      audioCtx = null;
      noiseBuf = null;
    }
  }

  return {
    isMuted: () => muted,
    setMuted(next) {
      muted = Boolean(next);
    },
    unlock,
    play,
    dispose,
  };
}
