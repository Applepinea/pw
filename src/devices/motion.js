import { Quaternion, Vector3 } from 'three';

/**
 * Knobs, rings, cranks, levers and paddles that move like the real ones. The picker (core/picker.js) turns them with
 * the finger; this file knows their click stops, limits and springs. Angles are radians about the part's own axis
 * (`turnAxis` in the model), 0 = as modelled.
 *
 * @typedef {Object} PartSpec
 * @property {'turn' | 'spring' | 'hold'} kind turn: stays where it is put; spring: a lever that jumps back when let go;
 *   hold: a paddle, pulled for as long as it is held
 * @property {number} [step] Same distance between all click stops, endless
 * @property {(k: number) => boolean} [skip] Stops that do not exist
 * @property {number[]} [stops] Click stops at uneven distances
 * @property {() => [number, number]} [limits] How far it can go right now
 * @property {number} [reach] Angle at the end of its travel (spring, hold)
 * @property {number} [travel] Finger movement in px for `reach`, for parts too small to follow the finger exactly
 * @property {boolean} [modulate] hold: moving the finger up lets go little by little
 * @property {number} [max] Fastest it turns by itself, radians per second
 * @property {number} [tap] Angle a tap adds, where there are no click stops
 * @property {(k: number, dir: number) => void} [onStep] A new click stop, or a lever reaching its end (k = dir)
 * @property {(share: number) => void} [onHold] hold: how far it is pulled, 0 to 1
 * @property {(angle: number, done: boolean) => void} [onTurn] Every movement by hand; done: let go
 */

const EASE = 20; // per second
const GIVE = 0.05; // radians a part yields at its end stop
const PULL = 0.35; // share of the finger movement that shows between two click stops
const LET_UP_PX = 80;
const NONE = () => [-Infinity, Infinity];

/**
 * @param {{ root: import('three').Object3D, device: string, bus: any, requestRender: () => void, parts: Record<string, PartSpec> }} opts
 */
export function createMotion({ root, device, bus, requestRender, parts }) {
  const all = new Map();
  const q = new Quaternion();
  let raf = 0;
  let last = 0;

  for (const [name, spec] of Object.entries(parts)) {
    const obj = root.getObjectByName(name);
    const axis = obj?.userData.turnAxis;
    if (!axis) continue; // placeholder model
    const p = { name, spec, obj, axis: new Vector3(...axis), base: obj.quaternion.clone(), v: 0, raw: 0, goal: 0, now: 0, k: 0, way: 1, timer: 0 };
    if (spec.stops) p.k = spec.stops.indexOf(0);
    obj.userData.restQuaternion = p.base; // framing ignores the turn (core/camera.js restingBox)
    all.set(name, p);
  }

  const show = (p, angle) => p.obj.quaternion.copy(p.base).multiply(q.setFromAxisAngle(p.axis, angle));

  function frame(time) {
    const dt = Math.min(0.05, (time - last) / 1000);
    last = time;
    let busy = false;
    for (const p of all.values()) {
      if (p.now === p.goal) continue;
      let d = (p.goal - p.now) * (1 - Math.exp(-dt * EASE));
      if (p.spec.max) d = Math.sign(d) * Math.min(Math.abs(d), p.spec.max * dt);
      p.now += d;
      if (Math.abs(p.goal - p.now) < 0.001) p.now = p.goal;
      show(p, p.now);
      if (p.now !== p.goal) busy = true;
    }
    requestRender();
    raf = busy ? requestAnimationFrame(frame) : 0;
  }

  function animate() {
    if (raf) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }

  const angleOf = (p, k) => (p.spec.stops ? p.spec.stops[k] : k * p.spec.step);

  function nearest(p, angle, way) {
    const { stops, step, skip } = p.spec;
    if (stops) return stops.reduce((best, a, i) => (Math.abs(a - angle) < Math.abs(stops[best] - angle) ? i : best), 0);
    let k = Math.round(angle / step);
    while (skip?.(k)) k += way || 1;
    return k;
  }

  function toStop(p, k) {
    const dir = Math.sign(k - p.k);
    p.k = k;
    p.v = angleOf(p, k);
    if (!dir) return;
    bus.emit('control:step', { device, name: p.name, dir });
    p.spec.onStep?.(k, dir);
  }

  /** @param {boolean} held Still in the hand: it gives a little between the stops and at the ends */
  function place(p, angle, held) {
    const { spec } = p;
    const [lo, hi] = (spec.limits ?? NONE)();
    const inside = Math.min(hi, Math.max(lo, angle));
    const over = held ? Math.max(-GIVE, Math.min(GIVE, (angle - inside) * 0.25)) : 0;
    p.raw = inside + over * 4;
    if (spec.step || spec.stops) {
      const k = nearest(p, inside, Math.sign(inside - p.v));
      if (k !== p.k) toStop(p, k);
      p.goal = p.v + (held ? (inside - p.v) * PULL + over : 0);
    } else {
      p.v = inside;
      p.goal = inside + over;
      spec.onTurn?.(inside, !held);
    }
    animate();
  }

  function flick(p, dir) {
    p.goal = p.spec.reach * dir;
    bus.emit('control:step', { device, name: p.name, dir });
    p.spec.onStep?.(dir, dir);
    clearTimeout(p.timer);
    p.timer = setTimeout(() => { p.goal = 0; animate(); }, 130);
    animate();
  }

  const api = {
    /** @returns {PartSpec | undefined} */
    spec: (name) => all.get(name)?.spec,
    axis: (name) => all.get(name)?.axis,
    grab(name) {
      const p = all.get(name);
      clearTimeout(p.timer);
      p.raw = p.spec.kind === 'spring' ? 0 : p.v;
      p.over = 0;
    },
    /** @param {number} by Radians the finger has moved it since the last call */
    move(name, by) {
      const p = all.get(name);
      if (p.spec.kind !== 'spring') {
        place(p, p.raw + by, true);
        return;
      }
      const { reach } = p.spec;
      p.raw = Math.max(-reach, Math.min(reach, p.raw + by));
      p.goal = p.raw;
      const end = Math.abs(p.raw) > reach * 0.6 ? Math.sign(p.raw) : 0;
      if (end && end !== p.over) {
        bus.emit('control:step', { device, name, dir: end });
        p.spec.onStep?.(end, end);
      }
      p.over = end;
      animate();
    },
    drop(name) {
      const p = all.get(name);
      if (p.spec.kind === 'spring') p.goal = 0;
      else place(p, p.v, false);
      animate();
    },
    /** A short tap: one click further, or the whole stroke. At the last stop it goes back the other way. */
    tap(name) {
      const p = all.get(name);
      const { spec } = p;
      if (spec.kind === 'spring') {
        flick(p, -1);
        return;
      }
      const [lo, hi] = (spec.limits ?? NONE)();
      if (spec.step) {
        place(p, angleOf(p, nearest(p, (p.k + 1) * spec.step, 1)), false);
        return;
      }
      if (spec.stops) {
        const can = (k) => k in spec.stops && spec.stops[k] >= lo - 1e-6 && spec.stops[k] <= hi + 1e-6;
        if (!can(p.k + p.way)) p.way = -p.way;
        if (can(p.k + p.way)) place(p, spec.stops[p.k + p.way], false);
        return;
      }
      if (hi - lo < 1e-6 || (p.v > hi - 1e-6 && !Number.isFinite(spec.tap))) {
        p.goal = p.v + GIVE; // locked: it only gives a little
        clearTimeout(p.timer);
        p.timer = setTimeout(() => { p.goal = p.v; animate(); }, 90);
        animate();
        return;
      }
      if (!Number.isFinite(spec.tap)) {
        place(p, hi, false);
        return;
      }
      if ((p.way > 0 && p.v > hi - 1e-6) || (p.way < 0 && p.v < lo + 1e-6)) p.way = -p.way;
      place(p, p.v + p.way * spec.tap, false);
    },
    /** Move a part from code, such as the ring that is coupled to the one in the hand. */
    set(name, k) {
      const p = all.get(name);
      if (!p || !(k in p.spec.stops)) return;
      p.k = k;
      p.v = p.spec.stops[k];
      p.goal = p.v;
      animate();
    },
    down(name) {
      const p = all.get(name);
      p.goal = p.spec.reach;
      if (!p.spec.modulate) bus.emit('control:step', { device, name, dir: 1 });
      p.spec.onHold?.(1);
      animate();
    },
    /** @param {number} up Pixels the finger has moved up since it took hold */
    slide(name, up) {
      const p = all.get(name);
      if (!p.spec.modulate) return;
      p.goal = p.spec.reach * (1 - Math.min(1, Math.max(0, up / LET_UP_PX)));
      p.spec.onHold?.(p.goal / p.spec.reach);
      animate();
    },
    up(name) {
      const p = all.get(name);
      p.goal = 0;
      p.spec.onHold?.(0);
      animate();
    },
    /** For tools/pipeline/cull-hidden.mjs: everything at share t of its travel; null = at rest. */
    pose(t) {
      for (const p of all.values()) {
        const { kind, reach, stops, limits, step } = p.spec;
        let [lo, hi] = [0, Math.PI * 2];
        if (kind === 'hold') hi = reach;
        else if (kind === 'spring') [lo, hi] = [-reach, reach];
        else if (stops) [lo, hi] = [Math.min(...stops), Math.max(...stops)];
        else if (!step && !p.spec.max) [lo, hi] = limits();
        show(p, t === null ? 0 : lo + (hi - lo) * t);
      }
      root.updateMatrixWorld(true);
    },
    dispose() {
      cancelAnimationFrame(raf);
      for (const p of all.values()) clearTimeout(p.timer);
      all.clear();
    },
  };
  Object.defineProperty(api, 'moving', { get: () => raf !== 0 }); // something still turns by itself or by hand
  return api;
}
