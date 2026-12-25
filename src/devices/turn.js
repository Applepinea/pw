import { Quaternion, Vector3 } from 'three';

/**
 * Turns knobs, rings and cranks step by step around one of their own axes. Steps add up when tapped quickly.
 * @param {() => void} requestRender
 */
export function createTurner(requestRender) {
  /** @type {Map<import('three').Object3D, { base: Quaternion, axis: Vector3, now: number, goal: number, raf: number, last: number }>} */
  const parts = new Map();
  const q = new Quaternion();

  function step(obj, s, time) {
    const dt = Math.min(0.05, (time - s.last) / 1000);
    s.last = time;
    s.now += (s.goal - s.now) * (1 - Math.exp(-dt * 18));
    if (Math.abs(s.goal - s.now) < 0.002) s.now = s.goal;
    obj.quaternion.copy(s.base).multiply(q.setFromAxisAngle(s.axis, s.now));
    requestRender();
    s.raf = s.now === s.goal ? 0 : requestAnimationFrame((t) => step(obj, s, t));
  }

  return {
    /**
     * @param {import('three').Object3D | null | undefined} obj
     * @param {[number, number, number]} axis In the part's own axes
     * @param {number} angle Radians to add
     */
    turn(obj, axis, angle) {
      if (!obj) return;
      let s = parts.get(obj);
      if (!s) {
        s = { base: obj.quaternion.clone(), axis: new Vector3(...axis), now: 0, goal: 0, raf: 0, last: 0 };
        parts.set(obj, s);
        obj.userData.restQuaternion = s.base; // framing ignores the turn (core/camera.js restingBox)
      }
      s.goal += angle;
      if (s.raf) return;
      s.last = performance.now();
      s.raf = requestAnimationFrame((t) => step(obj, s, t));
    },
    dispose() {
      for (const s of parts.values()) cancelAnimationFrame(s.raf);
      parts.clear();
    },
  };
}
