import { createFollow } from './follow.js';

/**
 * Scroll-driven progress controller for the enter animation.
 * Maps vertical scroll position purely to p in [0, 1] so scrolling up reverses naturally.
 * The progress sent out follows the scroll position smoothly (core/follow.js).
 *
 * Some devices stay a while once their screen fills the window (`holdVh` in config.js): the screen stands still there
 * and its page plays along with a second progress h, sent as `enter:hold`. The two never overlap: h begins when the
 * camera has arrived, and going back the camera waits until h is 0 again, so every change also runs backwards.
 */

const DONE_THRESHOLD = 0.999;
const HOLD_SPEED = 1.7; // of h per second at most: however hard the flick, the change can still be seen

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
 *   getHoldVh?: () => number, how long the current device stays, in window heights / 100
 *   getDeviceId?: () => string | null | undefined,
 *   spacerEl?: HTMLElement | null,
 *   addTicker: (fn: (dt: number, now: number) => any) => () => void,
 * }} opts
 * @returns {{
 *   readonly p: number, as shown
 *   readonly target: number, where the page is scrolled to
 *   readonly hold: number, h as shown
 *   readonly distance: number, scroll position in px at which p is 1
 *   reset: () => void,
 *   setEnabled: (enabled: boolean) => void,
 *   setDeviceId: (id: string | null) => void,
 *   syncSpacer: () => void,
 *   dispose: () => void,
 * }}
 */
export function createScroll({ bus, config, getDeviceId, getHoldVh, spacerEl = null, addTicker }) {
  let progress = 0;
  let wasDone = false;
  let enabled = true;
  let disposed = false;
  /** @type {string | null} */
  let deviceIdOverride = null;
  /** @type {(() => void) | null} */
  let stop = null;
  const follow = createFollow();
  const stay = createFollow();
  let holdVh = 0;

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
      if (h > 0) return (h * enterVh) / (enterVh + holdVh + 100);
    }
    const vh = enterVh;
    const innerH = typeof window !== 'undefined' ? window.innerHeight || 1 : 1;
    return (vh * innerH) / 100;
  }

  function syncSpacer() {
    if (!spacerEl) return;
    const vh = Number(config?.enterScrollVh) || 180;
    holdVh = Number(getHoldVh?.()) || 0;
    // One extra viewport, so the content only enters the view once p reaches 1.
    spacerEl.style.height = `${vh + holdVh + 100}vh`;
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
    follow.aim(stay.value > 0 ? 1 : clamp(raw, 0, 1), now);
    let moving = follow.step(dt, stay.value > 0 ? 1 : leastFor(raw));
    emitProgress(follow.value);
    if (holdVh || stay.value) {
      stay.aim(follow.value >= DONE_THRESHOLD ? readHold(raw) : 0, now);
      const before = stay.value;
      moving = stay.step(dt, 0, HOLD_SPEED) || moving || (stay.value === 0 && follow.value !== clamp(raw, 0, 1));
      if (stay.value !== before) bus.emit('enter:hold', { id: resolveDeviceId(), h: stay.value });
    }
    if (!moving) stop = null;
    return moving;
  }

  /** @param {number} raw as from readScroll */
  const readHold = (raw) => (holdVh ? clamp(((raw - 1) * (Number(config?.enterScrollVh) || 180)) / holdVh, 0, 1) : 0);

  function scheduleRead() {
    if (disposed || !enabled || stop) return;
    // Further down the page nothing here changes any more: every frame drawn for it would be taken from the scrolling.
    const raw = readScroll();
    if (follow.value === clamp(raw, 0, 1) && stay.value === readHold(raw)) return;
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
    stay.jump(0);
    progress = 0;
    wasDone = false;
    bus.emit('enter:hold', { id, h: 0 });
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
    syncSpacer();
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
    get hold() {
      return stay.value;
    },
    get distance() {
      return getEnterDistance();
    },
    reset,
    setEnabled,
    setDeviceId,
    syncSpacer,
    dispose,
  };
}
