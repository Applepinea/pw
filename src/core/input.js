/**
 * Device-switching input controller: touch swipe, pointer drag, arrow keys,
 * and debounced horizontal trackpad wheel.
 */

const INTERACTIVE_SELECTOR = '#nav, input, textarea, button, a, [role="dialog"]';
// Focused nav buttons must not swallow the arrow keys; only text fields and dialogs keep them.
const KEY_BLOCK_SELECTOR = 'input, textarea, select, dialog, [role="dialog"]';
const DOMINANCE_RATIO = 1.2;
const WHEEL_COOLDOWN_MS = 450;
const WHEEL_IDLE_RESET_MS = 180;
const DEFAULT_SWIPE_THRESHOLD_PX = 48;
const DEFAULT_WHEEL_THRESHOLD_PX = 60;

/**
 * Check whether an event target sits inside interactive UI chrome.
 * @param {EventTarget | null} node
 * @returns {boolean}
 */
function isInteractiveTarget(node) {
  if (!node || typeof Element === 'undefined') return false;
  if (!(node instanceof Element)) return false;
  return Boolean(node.closest(INTERACTIVE_SELECTOR));
}

/**
 * @typedef {Object} InputOptions
 * @property {EventTarget | null} [target] Surface for pointer/touch/wheel events
 * @property {import('./bus.js').EventBus | null} [bus] Optional event bus
 * @property {Partial<typeof import('../config.js').config>} [config] Site config
 * @property {() => void} [onPrev] Switch to previous device
 * @property {() => void} [onNext] Switch to next device
 * @property {() => boolean} [canSwitch] Guard returning false when switching is locked
 */

/**
 * Bind device-switching gestures and keyboard shortcuts.
 * Vertical touch and wheel movement is never prevented so native scrolling works.
 * @param {InputOptions} opts
 * @returns {{ dispose: () => void }}
 */
export function createInput({ target, bus, config, onPrev, onNext, canSwitch } = {}) {
  const surface = target || (typeof window !== 'undefined' ? window : null);
  const swipeThreshold = Number(config?.swipeThresholdPx) || DEFAULT_SWIPE_THRESHOLD_PX;
  const wheelThreshold = Number(config?.wheelThresholdPx) || DEFAULT_WHEEL_THRESHOLD_PX;
  const allowSwitch = typeof canSwitch === 'function' ? canSwitch : () => true;

  let disposed = false;

  /** @type {{ id: number, x: number, y: number } | null} */
  let touchState = null;
  /** @type {{ id: number, x: number, y: number } | null} */
  let pointerState = null;

  let wheelAccumX = 0;
  let wheelLastEventMs = 0;
  let wheelLockedUntil = 0;

  // Keep reference to bus without inventing custom events (PLAN.md §5.3)
  void bus;

  function trigger(dir) {
    if (disposed || !allowSwitch()) return;
    if (dir > 0) {
      onNext?.();
    } else if (dir < 0) {
      onPrev?.();
    }
  }

  function evalSwipe(dx, dy) {
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);
    if (absX < swipeThreshold) return 0;
    if (absX <= absY * DOMINANCE_RATIO) return 0;
    // Swipe/drag left reveals next device; right reveals previous
    return dx < 0 ? 1 : -1;
  }

  // --- Mobile touch swipe (passive so vertical scroll stays native) ---

  function onTouchStart(e) {
    if (disposed || !allowSwitch()) return;
    if (isInteractiveTarget(e.target)) return;
    if (!e.touches || e.touches.length !== 1) {
      touchState = null;
      return;
    }
    const t = e.touches[0];
    touchState = { id: t.identifier, x: t.clientX, y: t.clientY };
  }

  function onTouchMove(e) {
    if (!touchState || !e.touches) return;
    if (e.touches.length !== 1) {
      touchState = null;
    }
  }

  function onTouchEnd(e) {
    if (!touchState) return;
    const state = touchState;
    touchState = null;
    if (disposed || !allowSwitch()) return;
    const list = e.changedTouches;
    if (!list) return;
    for (let i = 0; i < list.length; i += 1) {
      const t = list[i];
      if (t.identifier !== state.id) continue;
      const dir = evalSwipe(t.clientX - state.x, t.clientY - state.y);
      if (dir !== 0) trigger(dir);
      break;
    }
  }

  function onTouchCancel() {
    touchState = null;
  }

  // --- Desktop pointer drag (mouse / pen; touch handled above) ---

  function onPointerDown(e) {
    if (disposed || !allowSwitch()) return;
    if (e.pointerType === 'touch') return;
    if (!e.isPrimary || e.button !== 0) return;
    if (isInteractiveTarget(e.target)) return;
    pointerState = { id: e.pointerId, x: e.clientX, y: e.clientY };
  }

  function onPointerUp(e) {
    if (!pointerState || e.pointerId !== pointerState.id) return;
    const state = pointerState;
    pointerState = null;
    if (disposed || !allowSwitch()) return;
    const dir = evalSwipe(e.clientX - state.x, e.clientY - state.y);
    if (dir !== 0) trigger(dir);
  }

  function onPointerCancel(e) {
    if (pointerState && e.pointerId === pointerState.id) {
      pointerState = null;
    }
  }

  // --- Keyboard ArrowLeft / ArrowRight ---

  function onKeyDown(e) {
    if (disposed || !allowSwitch()) return;
    if (e.defaultPrevented || e.repeat) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.target instanceof Element && e.target.closest(KEY_BLOCK_SELECTOR)) return;
    if (e.key === 'ArrowRight') {
      trigger(1);
    } else if (e.key === 'ArrowLeft') {
      trigger(-1);
    }
  }

  // --- Debounced horizontal trackpad wheel ---

  function onWheel(e) {
    if (disposed || !allowSwitch()) {
      wheelAccumX = 0;
      return;
    }
    if (isInteractiveTarget(e.target)) return;

    const now = performance.now();
    if (now < wheelLockedUntil) return;

    if (now - wheelLastEventMs > WHEEL_IDLE_RESET_MS) {
      wheelAccumX = 0;
    }
    wheelLastEventMs = now;

    const dx = e.deltaX || 0;
    const dy = e.deltaY || 0;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);

    // Ignore vertical scrolling gestures
    if (absX === 0 || absX <= absY * DOMINANCE_RATIO) {
      wheelAccumX = 0;
      return;
    }

    // Reset accumulator when horizontal direction reverses
    if (wheelAccumX !== 0 && Math.sign(dx) !== Math.sign(wheelAccumX)) {
      wheelAccumX = 0;
    }

    wheelAccumX += dx;
    if (Math.abs(wheelAccumX) >= wheelThreshold) {
      const dir = wheelAccumX > 0 ? 1 : -1;
      wheelAccumX = 0;
      wheelLockedUntil = now + WHEEL_COOLDOWN_MS;
      trigger(dir);
    }
  }

  // --- Attach listeners ---

  if (surface) {
    surface.addEventListener('touchstart', onTouchStart, { passive: true });
    surface.addEventListener('touchmove', onTouchMove, { passive: true });
    surface.addEventListener('touchend', onTouchEnd, { passive: true });
    surface.addEventListener('touchcancel', onTouchCancel, { passive: true });
    surface.addEventListener('pointerdown', onPointerDown);
    surface.addEventListener('pointerup', onPointerUp);
    surface.addEventListener('pointercancel', onPointerCancel);
    surface.addEventListener('wheel', onWheel, { passive: true });
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', onKeyDown);
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    touchState = null;
    pointerState = null;
    wheelAccumX = 0;
    if (surface) {
      surface.removeEventListener('touchstart', onTouchStart);
      surface.removeEventListener('touchmove', onTouchMove);
      surface.removeEventListener('touchend', onTouchEnd);
      surface.removeEventListener('touchcancel', onTouchCancel);
      surface.removeEventListener('pointerdown', onPointerDown);
      surface.removeEventListener('pointerup', onPointerUp);
      surface.removeEventListener('pointercancel', onPointerCancel);
      surface.removeEventListener('wheel', onWheel);
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', onKeyDown);
    }
  }

  return { dispose };
}
