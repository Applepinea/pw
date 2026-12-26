import * as THREE from 'three';
import { createGrab } from './grab.js';

/**
 * Ignore transparent glass meshes (e.g. front_glass, screen_glass, *_glass)
 * so buttons behind covers remain clickable.
 * @param {THREE.Object3D} obj
 */
function isGlassMesh(obj) {
  return typeof obj?.name === 'string' && obj.name.toLowerCase().endsWith('_glass');
}

const TOUCH_RINGS = [6, 11, 16]; // px around the finger that are searched for a button
const OWN_TOUCH = ['wheel', 'screen_bottom']; // surfaces with a use of their own, up to their edges
const TAP_WAIT_MS = 90; // a finger that moves on within this time is swiping, not pressing
const TAP_SLOP_PX = 8;
/** Everything on a device that reacts to a tap. */
const PRESSABLE = /^(btn_|paddle_|knob_|toggle_|roller_|ring_|lever_|clutch_|crank)/;
const TURN_SLOP_PX = 4; // mouse; a finger has to be judged by its first movement, before the browser scrolls

/**
 * Walk upward from a hit object to find the nearest ancestor named btn_*.
 * @param {THREE.Object3D | null} start
 * @param {THREE.Object3D} root
 * @returns {THREE.Object3D | null}
 */
function findButtonAncestor(start, root) {
  let cur = start;
  while (cur) {
    if (typeof cur.name === 'string' && PRESSABLE.test(cur.name)) {
      return cur;
    }
    if (cur === root) break;
    cur = cur.parent;
  }
  return null;
}

/**
 * Pointer raycaster that detects btn_* clicks, emits button:down / button:up, turns the parts of a device's `motion`
 * (devices/motion.js) with the finger,
 * and forwards unhandled pointer events to onPointerFallback.
 * @param {{
 *   canvas: HTMLCanvasElement,
 *   camera: THREE.Camera,
 *   bus: import('./bus.js').EventBus,
 *   getRoot: () => THREE.Object3D | null,
 *   getDeviceId: () => string | null,
 *   nativeScroll?: boolean, the browser scrolls the page under the canvas (not with core/pan.js)
 *   getInstance?: () => any, the device module's instance: `motion` and `latched(name)` are used
 *   press?: ReturnType<import('./press.js').createPress>,
 *   onPointerFallback?: (e: PointerEvent) => void,
 * }} opts
 */
export function createPicker({ canvas, camera, bus, getRoot, getDeviceId, getInstance, nativeScroll = true, press, onPointerFallback }) {
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();

  /** @type {Map<number, THREE.Object3D>} */
  const pressedByPointer = new Map();

  let disposed = false;

  /**
   * @param {number} x @param {number} y @param {boolean} near Also look around the point
   * @returns {{ button: THREE.Object3D, point: THREE.Vector3 } | null}
   */
  function pickButton(x, y, near) {
    const root = getRoot?.();
    if (!root || !camera) return null;

    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;

    const direct = pickAt(x, y, rect, root);
    if (direct.button || !near || OWN_TOUCH.includes(direct.surface)) return direct.button ? direct : null;
    // A fingertip covers far more than the smallest buttons: take the closest one around it.
    for (const r of TOUCH_RINGS) {
      for (let k = 0; k < 8; k += 1) {
        const a = (k * Math.PI) / 4;
        const around = pickAt(x + Math.cos(a) * r, y + Math.sin(a) * r, rect, root);
        if (around.button) return around;
      }
    }
    return null;
  }

  /** What lies under one point of the window. */
  function pickAt(x, y, rect, root) {
    ndc.x = ((x - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((y - rect.top) / rect.height) * 2 + 1;

    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObject(root, true);

    for (const hit of hits) {
      if (!hit.object.visible || isGlassMesh(hit.object)) continue;
      // Stop at the first non-glass visible surface so rear buttons aren't clicked through the body.
      const button = findButtonAncestor(hit.object, root);
      // Where it was hit, in the button's own axes (the d-pad needs to know which arm).
      return button ? { button, point: button.worldToLocal(hit.point.clone()) } : { button: null, surface: hit.object.name };
    }
    return { button: null };
  }

  /** Paddles and levers held down: the page must not scroll or slide meanwhile. */
  function own(on) {
    if (on) canvas.dataset.wheelActive = '1';
    else delete canvas.dataset.wheelActive;
  }

  const motionOf = (btn) => {
    const motion = getInstance?.()?.motion;
    return motion?.spec(btn.name) ? motion : null;
  };

  /**
   * The part being turned.
   * @type {{ id: number, touch: boolean, name: string, motion: any, grab: any, x: number, y: number, state: 'new' | 'turning' } | null}
   */
  let held = null;

  function take(e, picked) {
    const { button, point } = picked;
    const motion = motionOf(button);
    const { travel, reach } = motion.spec(button.name);
    held = {
      id: e.pointerId, touch: e.pointerType === 'touch', name: button.name, motion, x: e.clientX, y: e.clientY, state: 'new',
      grab: createGrab({
        obj: button, axis: motion.axis(button.name), point, x: e.clientX, y: e.clientY, camera,
        rect: canvas.getBoundingClientRect(), travel, reach,
      }),
    };
  }

  function turnTo(e) {
    const [dx, dy] = [e.clientX - held.x, e.clientY - held.y];
    if (held.state === 'new') {
      if (Math.hypot(dx, dy) < (held.touch ? 1 : TURN_SLOP_PX)) return;
      if (!held.grab.along(dx, dy)) {
        held = null; // a swipe to the next device, or a scroll
        return;
      }
      held.state = 'turning';
      own(true);
      held.motion.grab(held.name);
    }
    held.motion.move(held.name, held.grab.turn(e.clientX, e.clientY));
  }

  function letGo(e) {
    const { state, motion, name } = held;
    held = null;
    if (state === 'turning') {
      own(false);
      motion.drop(name);
    } else if (e.type !== 'pointercancel') {
      motion.tap(name);
    }
  }

  function pressDown(id, picked) {
    const btn = picked.button;
    pressedByPointer.set(id, btn);
    const motion = motionOf(btn);
    if (motion) {
      motion.down(btn.name);
      own(true);
    } else press?.down?.(btn);
    bus?.emit?.('button:down', { device: getDeviceId?.(), name: btn.name, point: picked.point });
  }

  /** A finger that has just landed: a tap, or the start of a swipe. */
  let waiting = null;

  function stopWaiting() {
    if (waiting) clearTimeout(waiting.timer);
    waiting = null;
  }

  /** @type {Map<number, number>} Where each pointer came down, for paddles that are let go little by little */
  const startY = new Map();

  /** @param {PointerEvent} e */
  function onPointerDown(e) {
    if (disposed) return;
    stopWaiting();
    startY.set(e.pointerId, e.clientY);
    const touch = e.pointerType === 'touch';
    const picked = pickButton(e.clientX, e.clientY, touch);
    if (!picked) {
      onPointerFallback?.(e);
      return;
    }
    const kind = motionOf(picked.button)?.spec(picked.button.name).kind;
    if (kind && kind !== 'hold') {
      if (!held) take(e, picked);
      return;
    }
    if (!touch) {
      pressDown(e.pointerId, picked);
      return;
    }
    waiting = {
      id: e.pointerId, x: e.clientX, y: e.clientY, picked,
      timer: setTimeout(() => {
        waiting = null;
        pressDown(e.pointerId, picked);
      }, TAP_WAIT_MS),
    };
  }

  /** The page would scroll away under a finger that is turning something. */
  function onTouchMove(e) {
    if (canvas.dataset.wheelActive === '1' && (held || pressedByPointer.size) && e.cancelable) e.preventDefault();
  }

  /** @param {PointerEvent} e */
  function onPointerMove(e) {
    if (held?.id === e.pointerId) {
      turnTo(e);
      return;
    }
    const btn = pressedByPointer.get(e.pointerId);
    if (btn) {
      if (startY.has(e.pointerId)) motionOf(btn)?.slide(btn.name, startY.get(e.pointerId) - e.clientY);
      return;
    }
    if (waiting?.id === e.pointerId && Math.hypot(e.clientX - waiting.x, e.clientY - waiting.y) > TAP_SLOP_PX) stopWaiting();
  }

  /** @param {PointerEvent} e */
  function onPointerEnd(e) {
    if (disposed) return;
    startY.delete(e.pointerId);
    if (held?.id === e.pointerId) {
      letGo(e);
      return;
    }
    if (waiting?.id === e.pointerId) {
      const { picked } = waiting;
      stopWaiting();
      if (e.type === 'pointercancel') return;
      // Tapped and gone within the waiting time: press now, let go once it has been seen.
      pressDown(e.pointerId, picked);
      const { pointerId } = e;
      setTimeout(() => release(pointerId), TAP_WAIT_MS);
      return;
    }
    if (!release(e.pointerId)) onPointerFallback?.(e);
  }

  function release(id) {
    const btn = pressedByPointer.get(id);
    if (disposed || !btn) return false;
    pressedByPointer.delete(id);
    const motion = motionOf(btn);
    if (motion) {
      motion.up(btn.name);
      own(false);
    } else if (!getInstance?.()?.latched?.(btn.name)) press?.up?.(btn);
    bus?.emit?.('button:up', { device: getDeviceId?.(), name: btn.name });
    return true;
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerEnd);
  canvas.addEventListener('pointercancel', onPointerEnd);
  // Followed outside the canvas as well: a mouse turning a crank easily leaves it.
  const outside = (fn) => (e) => { if (held && e.target !== canvas) fn(e); };
  const [moveOutside, endOutside] = [outside(onPointerMove), outside(onPointerEnd)];
  window.addEventListener('pointermove', moveOutside);
  window.addEventListener('pointerup', endOutside);
  if (nativeScroll) canvas.addEventListener('touchmove', onTouchMove, { passive: false });

  function dispose() {
    if (disposed) return;
    disposed = true;
    canvas.removeEventListener('pointerdown', onPointerDown);
    canvas.removeEventListener('pointermove', onPointerMove);
    canvas.removeEventListener('pointerup', onPointerEnd);
    stopWaiting();
    canvas.removeEventListener('pointercancel', onPointerEnd);
    window.removeEventListener('pointermove', moveOutside);
    window.removeEventListener('pointerup', endOutside);
    canvas.removeEventListener('touchmove', onTouchMove);
    for (const btn of pressedByPointer.values()) {
      press?.up?.(btn);
    }
    pressedByPointer.clear();
  }

  /** The finger turns out to scroll the page: let go of whatever it came down on. */
  function cancel() {
    stopWaiting();
    held = null;
    for (const id of [...pressedByPointer.keys()]) release(id);
  }

  return { dispose, cancel };
}
