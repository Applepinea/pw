import * as THREE from 'three';

/**
 * Ignore transparent glass meshes (e.g. front_glass, screen_glass, *_glass)
 * so buttons behind covers remain clickable.
 * @param {THREE.Object3D} obj
 */
function isGlassMesh(obj) {
  return typeof obj?.name === 'string' && obj.name.toLowerCase().endsWith('_glass');
}

const TOUCH_RINGS = [6, 11, 16]; // px around the finger that are searched for a button
const TAP_WAIT_MS = 90; // a finger that moves on within this time is swiping, not pressing
const TAP_SLOP_PX = 8;
/** Everything on a device that reacts to a tap. */
const PRESSABLE = /^(btn_|paddle_|knob_|toggle_|crank$)/;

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
 * Pointer raycaster that detects btn_* clicks, emits button:down / button:up,
 * and forwards unhandled pointer events to onPointerFallback.
 * @param {{
 *   canvas: HTMLCanvasElement,
 *   camera: THREE.Camera,
 *   bus: import('./bus.js').EventBus,
 *   getRoot: () => THREE.Object3D | null,
 *   getDeviceId: () => string | null,
 *   press?: ReturnType<import('./press.js').createPress>,
 *   onPointerFallback?: (e: PointerEvent) => void,
 * }} opts
 */
export function createPicker({ canvas, camera, bus, getRoot, getDeviceId, press, onPointerFallback }) {
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();

  /** @type {Map<number, THREE.Object3D>} */
  const pressedByPointer = new Map();

  let disposed = false;

  /**
   * @param {PointerEvent} e
   * @returns {{ button: THREE.Object3D, point: THREE.Vector3 } | null}
   */
  function pickButton(x, y, near) {
    const root = getRoot?.();
    if (!root || !camera) return null;

    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;

    const direct = pickAt(x, y, rect, root);
    if (direct.button || !near || direct.surface === 'wheel') return direct.button ? direct : null;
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

  function pressDown(id, picked) {
    const btn = picked.button;
    pressedByPointer.set(id, btn);
    press?.down?.(btn);
    bus?.emit?.('button:down', { device: getDeviceId?.(), name: btn.name, point: picked.point });
  }

  /** A finger that has just landed: a tap, or the start of a swipe. */
  let waiting = null;

  function stopWaiting() {
    if (waiting) clearTimeout(waiting.timer);
    waiting = null;
  }

  /** @param {PointerEvent} e */
  function onPointerDown(e) {
    if (disposed) return;
    stopWaiting();
    const touch = e.pointerType === 'touch';
    const picked = pickButton(e.clientX, e.clientY, touch);
    if (!picked) {
      onPointerFallback?.(e);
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

  /** @param {PointerEvent} e */
  function onPointerMove(e) {
    if (waiting?.id === e.pointerId && Math.hypot(e.clientX - waiting.x, e.clientY - waiting.y) > TAP_SLOP_PX) stopWaiting();
  }

  /** @param {PointerEvent} e */
  function onPointerEnd(e) {
    if (disposed) return;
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
    press?.up?.(btn);
    bus?.emit?.('button:up', { device: getDeviceId?.(), name: btn.name });
    return true;
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerEnd);
  canvas.addEventListener('pointercancel', onPointerEnd);

  function dispose() {
    if (disposed) return;
    disposed = true;
    canvas.removeEventListener('pointerdown', onPointerDown);
    canvas.removeEventListener('pointermove', onPointerMove);
    canvas.removeEventListener('pointerup', onPointerEnd);
    stopWaiting();
    canvas.removeEventListener('pointercancel', onPointerEnd);
    for (const btn of pressedByPointer.values()) {
      press?.up?.(btn);
    }
    pressedByPointer.clear();
  }

  return { dispose };
}
