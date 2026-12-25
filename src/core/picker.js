import * as THREE from 'three';

/**
 * Ignore transparent glass meshes (e.g. front_glass, screen_glass, *_glass)
 * so buttons behind covers remain clickable.
 * @param {THREE.Object3D} obj
 */
function isGlassMesh(obj) {
  return typeof obj?.name === 'string' && obj.name.toLowerCase().endsWith('_glass');
}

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
  function pickButton(e) {
    const root = getRoot?.();
    if (!root || !camera) return null;

    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;

    ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObject(root, true);

    for (const hit of hits) {
      if (!hit.object.visible || isGlassMesh(hit.object)) continue;
      // Stop at the first non-glass visible surface so rear buttons aren't clicked through the body.
      const button = findButtonAncestor(hit.object, root);
      // Where it was hit, in the button's own axes (the d-pad needs to know which arm).
      return button && { button, point: button.worldToLocal(hit.point.clone()) };
    }
    return null;
  }

  /** @param {PointerEvent} e */
  function onPointerDown(e) {
    if (disposed) return;
    const picked = pickButton(e);
    if (!picked) {
      onPointerFallback?.(e);
      return;
    }
    const btn = picked.button;
    pressedByPointer.set(e.pointerId, btn);
    press?.down?.(btn);
    bus?.emit?.('button:down', { device: getDeviceId?.(), name: btn.name, point: picked.point });
  }

  /** @param {PointerEvent} e */
  function onPointerEnd(e) {
    if (disposed) return;
    const btn = pressedByPointer.get(e.pointerId);
    if (!btn) {
      onPointerFallback?.(e);
      return;
    }
    pressedByPointer.delete(e.pointerId);
    press?.up?.(btn);
    bus?.emit?.('button:up', { device: getDeviceId?.(), name: btn.name });
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointerup', onPointerEnd);
  canvas.addEventListener('pointercancel', onPointerEnd);

  function dispose() {
    if (disposed) return;
    disposed = true;
    canvas.removeEventListener('pointerdown', onPointerDown);
    canvas.removeEventListener('pointerup', onPointerEnd);
    canvas.removeEventListener('pointercancel', onPointerEnd);
    for (const btn of pressedByPointer.values()) {
      press?.up?.(btn);
    }
    pressedByPointer.clear();
  }

  return { dispose };
}
