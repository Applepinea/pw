import { createFollow } from './follow.js';

/**
 * Scroll-driven progress controller for the enter animation.
 * Maps vertical scroll position purely to p in [0, 1] so scrolling up reverses naturally.
 * The progress sent out follows the scroll position smoothly (core/follow.js).
 */

const DONE_THRESHOLD = 0.999;

/**
 * How far p must be at least for a scroll position (1 = the content begins to come in). From there on the device's
 * screen moves with the page, so it has to have arrived by then (TAKE_OVER in ui/screenlayer.js).
 */
const leastFor = (raw) => (raw >= 1 ? Math.min(1, 0.97 + (raw - 1) * 0.6) : raw - (raw > 0.7 ? 0.03 + (1 - raw) * 0.9 : 0.3));

/**
 * Clamp a number to [min, max].
 * @param {number} v
 * @param {number} min
 * @param {number} max
 * @returns {number}
 */
function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

/**
 * Create a scroll controller bound to a spacer element and event bus.
 * @param {{
 *   bus: import('./bus.js').EventBus,
 *   config?: { enterScrollVh?: number },
 *   getDeviceId?: () => string | null | undefined,
 *   spacerEl?: HTMLElement | null,
 *   addTicker: (fn: (dt: number, now: number) => any) => () => void,
 * }} opts
 * @returns {{
 *   readonly p: number, as shown
 *   readonly target: number, where the page is scrolled to
 *   reset: () => void,
 *   setEnabled: (enabled: boolean) => void,
 *   setDeviceId: (id: string | null) => void,
 *   syncSpacer: () => void,
 *   dispose: () => void,
 * }}
 */
export function createScroll({ bus, config, getDeviceId, spacerEl = null, addTicker }) {
  let progress = 0;
  let wasDone = false;
  let enabled = true;
  let disposed = false;
  /** @type {string | null} */
  let deviceIdOverride = null;
  /** @type {(() => void) | null} */
  let stop = null;
  const follow = createFollow();

  function resolveDeviceId() {
    if (deviceIdOverride !== null) return deviceIdOverride;
    return getDeviceId?.() ?? null;
  }

  /** Scroll distance that takes p from 0 to 1. Always reachable, however short the content is. */
  function getEnterDistance() {
    const enterVh = Number(config?.enterScrollVh) || 180;
    if (spacerEl) {
      const h = spacerEl.getBoundingClientRect().height || spacerEl.offsetHeight;
      // Share of the spacer, not innerHeight: that one jumps when a phone's address bar slides away.
      if (h > 0) return (h * enterVh) / (enterVh + 100);
    }
    const vh = enterVh;
    const innerH = typeof window !== 'undefined' ? window.innerHeight || 1 : 1;
    return (vh * innerH) / 100;
  }

  function syncSpacer() {
    if (!spacerEl) return;
    const vh = Number(config?.enterScrollVh) || 180;
    // One extra viewport, so the content only enters the view once p reaches 1.
    spacerEl.style.height = `${vh + 100}vh`;
  }

  function emitProgress(nextP, force = false) {
    const id = resolveDeviceId();
    const changed = Math.abs(nextP - progress) > 1e-6;
    progress = nextP;

    if (changed || force) {
      bus.emit('enter:progress', { id, p: progress });
      bus.emit('render:request');
    }

    const isDone = progress >= DONE_THRESHOLD;
    if (isDone && !wasDone) {
      wasDone = true;
      bus.emit('enter:done', { id });
    } else if (!isDone && wasDone) {
      wasDone = false;
      bus.emit('enter:back', { id });
    }
  }

  /** Scroll position: 0 = top, 1 = the content begins to come in, more = further down the page */
  function readScroll() {
    return Math.max(0, window.scrollY || 0) / Math.max(1, getEnterDistance());
  }

  // Runs in the render loop, right before the frame is drawn.
  function tick(dt, now) {
    if (disposed || !enabled) {
      stop = null;
      return false;
    }
    const raw = readScroll();
    follow.aim(clamp(raw, 0, 1), now);
    const moving = follow.step(dt, leastFor(raw));
    emitProgress(follow.value);
    if (!moving) stop = null;
    return moving;
  }

  function scheduleRead() {
    if (disposed || !enabled || stop) return;
    stop = addTicker(tick);
  }

  function onScroll() {
    scheduleRead();
  }

  function onResize() {
    syncSpacer();
    scheduleRead();
  }

  function reset() {
    stop?.();
    stop = null;
    if (typeof window !== 'undefined') {
      try {
        window.scrollTo({ top: 0, behavior: 'instant' });
      } catch {
        window.scrollTo(0, 0);
      }
    }
    const id = resolveDeviceId();
    const prevWasDone = wasDone;
    follow.jump(0);
    progress = 0;
    wasDone = false;
    bus.emit('enter:progress', { id, p: 0 });
    bus.emit('render:request');
    if (prevWasDone) {
      bus.emit('enter:back', { id });
    }
  }

  function setEnabled(bool) {
    const next = Boolean(bool);
    if (next === enabled) return;
    enabled = next;
    if (!enabled) {
      stop?.();
      stop = null;
    }
  }

  function setDeviceId(id) {
    deviceIdOverride = id ?? null;
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    stop?.();
    stop = null;
    if (typeof window !== 'undefined') {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
    }
  }

  syncSpacer();
  if (typeof window !== 'undefined') {
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });
  }

  return {
    get p() {
      return progress;
    },
    get target() {
      return clamp(readScroll(), 0, 1);
    },
    reset,
    setEnabled,
    setDeviceId,
    syncSpacer,
    dispose,
  };
}
