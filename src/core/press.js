import * as THREE from 'three';

const DEFAULT_AXIS = [0, 0, -1];
const DEFAULT_DEPTH = 0.0006;

/**
 * Normalize a pressAxis array into a unit THREE.Vector3.
 * @param {number[] | undefined} raw
 * @returns {THREE.Vector3}
 */
function toUnitAxis(raw) {
  const arr = Array.isArray(raw) && raw.length === 3 ? raw : DEFAULT_AXIS;
  const v = new THREE.Vector3(Number(arr[0]) || 0, Number(arr[1]) || 0, Number(arr[2]) || 0);
  if (v.lengthSq() < 1e-12) return new THREE.Vector3(...DEFAULT_AXIS);
  return v.normalize();
}

const turn = new THREE.Quaternion();
const axisOf = new THREE.Vector3();

/** @param {number} p */
function easeOutCubic(p) {
  const inv = 1 - p;
  return 1 - inv * inv * inv;
}

/**
 * Smooth mechanical button-press animator.
 * Records each object's rest position on first touch and removes its ticker when idle.
 * @param {{
 *   addTicker: (fn: (dt: number, now: number) => any) => () => void,
 *   requestRender?: () => void,
 *   durationMs?: number,
 * }} opts
 */
export function createPress({ addTicker, requestRender, durationMs = 80 }) {
  const baseDuration = Math.max(durationMs / 1000, 0.001);

  /** @type {WeakMap<THREE.Object3D, THREE.Vector3>} */
  const restPositions = new WeakMap();
  /** @type {WeakMap<THREE.Object3D, THREE.Quaternion>} */
  const restTurns = new WeakMap();
  /** @type {WeakMap<THREE.Object3D, number>} Last pressed amount (0..1), kept after the animation ends. */
  const amounts = new WeakMap();

  /**
   * @type {Map<THREE.Object3D, {
   *   rest: THREE.Vector3,
   *   turned: THREE.Quaternion,
   *   axis: THREE.Vector3,
   *   depth: number,
   *   t: number,
   *   from: number,
   *   target: number,
   *   elapsed: number,
   *   duration: number,
   *   returnToRest: boolean,
   * }>}
   */
  const active = new Map();

  /** @type {(() => void) | null} */
  let removeTicker = null;
  let disposed = false;

  function ensureRest(obj) {
    let rest = restPositions.get(obj);
    if (!rest) {
      rest = obj.position.clone();
      restPositions.set(obj, rest);
    }
    return rest;
  }

  function applyOffset(obj, state) {
    amounts.set(obj, state.t);
    obj.position.set(
      state.rest.x + state.axis.x * state.depth * state.t,
      state.rest.y + state.axis.y * state.depth * state.t,
      state.rest.z + state.axis.z * state.depth * state.t,
    );
    obj.userData.pressed = state.t;
    // Optional userData.pressTilt, a rotation vector (rad): a button that gives way more on one side
    const tilt = obj.userData.pressTilt;
    if (!tilt) return;
    const angle = axisOf.fromArray(tilt).length();
    obj.quaternion.copy(state.turned).multiply(turn.setFromAxisAngle(axisOf.normalize(), angle * state.t));
  }

  function tick(dt) {
    if (disposed || active.size === 0) {
      removeTicker = null;
      return false;
    }

    for (const [obj, state] of Array.from(active.entries())) {
      state.elapsed += dt;
      const p = state.duration > 0 ? Math.min(state.elapsed / state.duration, 1) : 1;
      state.t = state.from + (state.target - state.from) * easeOutCubic(p);
      applyOffset(obj, state);

      if (p >= 1) {
        if (state.returnToRest) {
          state.from = state.t;
          state.target = 0;
          state.elapsed = 0;
          state.duration = baseDuration;
          state.returnToRest = false;
        } else {
          active.delete(obj);
        }
      }
    }

    requestRender?.();

    if (active.size === 0) {
      removeTicker = null;
      return false;
    }
    return true;
  }

  function ensureTicker() {
    if (!removeTicker && !disposed && active.size > 0) {
      removeTicker = addTicker(tick);
    }
  }

  function animate(obj, target, returnToRest) {
    if (disposed || !obj?.position) return;
    const rest = ensureRest(obj);
    const axis = toUnitAxis(obj.userData?.pressAxis);
    const depth = typeof obj.userData?.pressDepth === 'number'
      ? obj.userData.pressDepth
      : DEFAULT_DEPTH;

    const existing = active.get(obj);
    const currentT = existing ? existing.t : (amounts.get(obj) ?? 0);
    const distance = Math.abs(target - currentT);

    // Quick press() from near-rest should still animate cleanly.
    const duration = Math.max(baseDuration * Math.max(distance, returnToRest ? 1 : 0), 0.001);

    if (distance < 1e-4 && !returnToRest) {
      if (existing) {
        existing.t = target;
        applyOffset(obj, existing);
        active.delete(obj);
      }
      return;
    }

    if (!restTurns.has(obj)) restTurns.set(obj, obj.quaternion.clone());
    active.set(obj, {
      rest,
      turned: restTurns.get(obj),
      axis,
      depth,
      t: currentT,
      from: currentT,
      target,
      elapsed: 0,
      duration,
      returnToRest,
    });
    ensureTicker();
  }

  /**
   * Quick tap: animate down then automatically return to rest.
   * @param {THREE.Object3D} obj
   */
  function press(obj) {
    animate(obj, 1, true);
  }

  /**
   * Animate button down and hold until up() or reset().
   * @param {THREE.Object3D} obj
   */
  function down(obj) {
    animate(obj, 1, false);
  }

  /**
   * Animate button back up to its recorded rest position.
   * @param {THREE.Object3D} obj
   */
  function up(obj) {
    if (disposed || !obj?.position || !restPositions.has(obj)) return;
    animate(obj, 0, false);
  }

  /**
   * Immediately snap button back to its rest position and stop animating it.
   * @param {THREE.Object3D} obj
   */
  function reset(obj) {
    if (!obj?.position) return;
    active.delete(obj);
    amounts.delete(obj);
    const rest = restPositions.get(obj);
    if (rest) {
      obj.position.copy(rest);
      if (restTurns.has(obj)) obj.quaternion.copy(restTurns.get(obj));
      obj.userData.pressed = 0;
      requestRender?.();
    }
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    removeTicker?.();
    removeTicker = null;
    active.clear();
  }

  return { press, down, up, reset, dispose };
}
