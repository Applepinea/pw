/**
 * Fingers and mouse on the open photo. One finger sideways slides to the next photo, up or down pulls it away; when it
 * is enlarged, it moves it. Two fingers enlarge. A touch that does not move is a tap.
 */
const START_PX = 8;
const SAMPLE_MS = 80; // the speed on letting go is taken from the last bit of the movement

/**
 * @param {HTMLElement} el
 * @param {{ isLarge: () => boolean, ready: () => boolean,
 *   slide: (dx: number) => void, slideEnd: (dx: number, speed: number) => void,
 *   pull: (dx: number, dy: number) => void, pullEnd: (dy: number, speed: number) => void,
 *   pan: (dx: number, dy: number) => void,
 *   pinch: (x: number, y: number, k: number) => void, pinchEnd: () => void,
 *   tap: (x: number, y: number, target: Element) => void }} on
 */
export function createTouch(el, on) {
  /** @type {Map<number, { x: number, y: number }>} */
  const fingers = new Map();
  let mode = ''; // '', slide, pull, pan, pinch, or done: ignore what is left of the gesture
  let start = null;
  let samples = [];

  const apart = () => {
    const [a, b] = [...fingers.values()];
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) };
  };

  function speed(axis) {
    const [a, b] = [samples[0], samples.at(-1)];
    return !a || b.t === a.t || performance.now() - b.t > SAMPLE_MS ? 0 : (b[axis] - a[axis]) / (b.t - a.t);
  }

  function onDown(e) {
    if (!on.ready() || (e.pointerType === 'mouse' && e.button !== 0)) return;
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.size === 1) {
      mode = '';
      start = { x: e.clientX, y: e.clientY, target: e.target };
      samples = [];
    } else if (fingers.size === 2) {
      if (mode === 'slide') on.slideEnd(0, 0);
      if (mode === 'pull') on.pullEnd(0, 0);
      mode = 'pinch';
      start = apart();
    }
  }

  function onMove(e) {
    const f = fingers.get(e.pointerId);
    if (!f) return;
    const [dx, dy] = [e.clientX - f.x, e.clientY - f.y];
    if (mode === 'pinch') {
      Object.assign(f, { x: e.clientX, y: e.clientY });
      const now = apart();
      on.pan(now.x - start.x, now.y - start.y);
      on.pinch(now.x, now.y, now.d / start.d);
      start = now;
      return;
    }
    const [sx, sy] = [e.clientX - start.x, e.clientY - start.y];
    if (!mode) {
      if (Math.max(Math.abs(sx), Math.abs(sy)) < START_PX) return;
      mode = on.isLarge() ? 'pan' : Math.abs(sx) >= Math.abs(sy) ? 'slide' : 'pull';
      el.setPointerCapture(e.pointerId); // from now on also outside the window
    }
    Object.assign(f, { x: e.clientX, y: e.clientY });
    const t = performance.now();
    samples.push({ t, x: e.clientX, y: e.clientY });
    while (t - samples[0].t > SAMPLE_MS) samples.shift();
    if (mode === 'pan') on.pan(dx, dy);
    else if (mode === 'slide') on.slide(sx);
    else if (mode === 'pull') on.pull(sx, sy);
  }

  function onUp(e) {
    if (!fingers.delete(e.pointerId)) return;
    const was = mode;
    if (was === 'pinch') {
      if (fingers.size) return;
      mode = '';
      on.pinchEnd();
      return;
    }
    mode = '';
    const lost = e.type === 'pointercancel';
    if (was === 'slide') on.slideEnd(lost ? 0 : e.clientX - start.x, lost ? 0 : speed('x'));
    else if (was === 'pull') on.pullEnd(lost ? 0 : e.clientY - start.y, lost ? 0 : speed('y'));
    else if (!was && !lost) on.tap(e.clientX, e.clientY, start.target);
  }

  const list = { pointerdown: onDown, pointermove: onMove, pointerup: onUp, pointercancel: onUp };
  for (const [type, fn] of Object.entries(list)) el.addEventListener(type, fn);
  return { dispose() { for (const [type, fn] of Object.entries(list)) el.removeEventListener(type, fn); } };
}
