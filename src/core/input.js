/**
 * Device-switching input controller: touch swipe, pointer drag, arrow keys,
 * and debounced horizontal trackpad wheel.
 */

const INTERACTIVE_SELECTOR = '#nav, input, textarea, button, a, [role="dialog"]';
// Focused nav buttons must not swallow the arrow keys; only text fields and dialogs keep them.
const KEY_BLOCK_SELECTOR = 'input, textarea, select, dialog, [role="dialog"]';
const DOMINANCE_RATIO = 1.2;
const DRAG_START_PX = 8;
const FLICK_PX_PER_MS = 0.45;
const WHEEL_COOLDOWN_MS = 600;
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
 * @property {(px: number) => void} [onDrag] Sideways finger or mouse movement, while it lasts
 * @property {(dir: number) => void} [onRelease] End of the drag: 1 = next, -1 = previous, 0 = stay
 * @property {() => void} [onNext] Switch to next device
 * @property {() => boolean} [canSwitch] Guard returning false when switching is locked
 */

/**
 * Bind device-switching gestures and keyboard shortcuts.
 * Vertical touch and wheel movement is never prevented so native scrolling works.
 * @param {InputOptions} opts
 * @returns {{ dispose: () => void }}
 */
export function createInput({ target, bus, config, onPrev, onNext, onDrag, onRelease, canSwitch } = {}) {
  const surface = target || (typeof window !== 'undefined' ? window : null);
  const swipeThreshold = Number(config?.swipeThresholdPx) || DEFAULT_SWIPE_THRESHOLD_PX;
  const wheelThreshold = Number(config?.wheelThresholdPx) || DEFAULT_WHEEL_THRESHOLD_PX;
  const allowSwitch = typeof canSwitch === 'function' ? canSwitch : () => true;

  let disposed = false;

  /**
   * The one gesture going on, touch or mouse.
   * @type {{ id: number, x: number, y: number, dx: number, dragging: boolean, lastX: number, lastT: number, speed: number } | null}
   */
  let gesture = null;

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

  function start(id, x, y) {
    gesture = { id, x, y, dx: 0, dragging: false, lastX: x, lastT: performance.now(), speed: 0 };
  }

  /** @returns {boolean} whether this is a sideways drag */
  function move(x, y) {
    const g = gesture;
    if (!g) return false;
    g.dx = x - g.x;
    if (!g.dragging) {
      const [ax, ay] = [Math.abs(g.dx), Math.abs(y - g.y)];
      if (Math.max(ax, ay) < DRAG_START_PX) return false;
      if (ax <= ay * DOMINANCE_RATIO || !allowSwitch()) {
        gesture = null; // a scroll, or the iPod wheel
        return false;
      }
      g.dragging = true;
    }
    const now = performance.now();
    if (now > g.lastT) g.speed = 0.6 * ((x - g.lastX) / (now - g.lastT)) + 0.4 * g.speed;
    g.lastX = x;
    g.lastT = now;
    onDrag?.(g.dx);
    return true;
  }

  function end(cancelled) {
    const g = gesture;
    gesture = null;
    if (!g?.dragging) return;
    // Far enough, or a quick flick in the same direction. Turning back before letting go cancels it.
    const speed = performance.now() - g.lastT > 90 ? 0 : g.speed;
    const flick = Math.abs(speed) > FLICK_PX_PER_MS && Math.sign(speed) === Math.sign(g.dx) && Math.abs(g.dx) > 20;
    const turnedBack = Math.abs(speed) > FLICK_PX_PER_MS && Math.sign(speed) !== Math.sign(g.dx);
    const go = !cancelled && !turnedBack && (flick || Math.abs(g.dx) >= swipeThreshold);
    onRelease?.(go ? (g.dx < 0 ? 1 : -1) : 0);
  }

  // --- Touch (passive; #scene has touch-action: pan-y, so vertical scrolling stays with the browser) ---

  const touchOf = (list) => (gesture && list ? Array.from(list).find((t) => t.identifier === gesture.id) : null);

  function onTouchStart(e) {
    if (e.touches.length !== 1) {
      end(true);
      return;
    }
    if (disposed || !allowSwitch() || isInteractiveTarget(e.target)) return;
    const t = e.touches[0];
    start(t.identifier, t.clientX, t.clientY);
  }

  function onTouchMove(e) {
    const t = touchOf(e.touches);
    if (t) move(t.clientX, t.clientY);
  }

  function onTouchEnd(e) {
    if (touchOf(e.changedTouches)) end(false);
  }

  function onTouchCancel() {
    end(true);
  }

  // --- Mouse / pen drag (touch handled above). Moves are followed outside the canvas too. ---

  function onPointerDown(e) {
    if (disposed || !allowSwitch()) return;
    if (e.pointerType === 'touch' || !e.isPrimary || e.button !== 0) return;
    if (isInteractiveTarget(e.target)) return;
    start(e.pointerId, e.clientX, e.clientY);
  }

  const isOurs = (e) => e.pointerType !== 'touch' && gesture?.id === e.pointerId;

  function onPointerMove(e) {
    if (isOurs(e)) move(e.clientX, e.clientY);
  }

  function onPointerUp(e) {
    if (isOurs(e)) end(false);
  }

  function onPointerCancel(e) {
    if (isOurs(e)) end(true);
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
    surface.addEventListener('wheel', onWheel, { passive: true });
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerCancel);
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    gesture = null;
    wheelAccumX = 0;
    if (surface) {
      surface.removeEventListener('touchstart', onTouchStart);
      surface.removeEventListener('touchmove', onTouchMove);
      surface.removeEventListener('touchend', onTouchEnd);
      surface.removeEventListener('touchcancel', onTouchCancel);
      surface.removeEventListener('pointerdown', onPointerDown);
      surface.removeEventListener('wheel', onWheel);
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
    }
  }

  return { dispose };
}
