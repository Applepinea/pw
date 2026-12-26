/**
 * Vertical scrolling by our own hand, for touches that start on the 3D picture on iPhones.
 *
 * While a finger drags a page with Safari's own scrolling, Safari calls the page back less and less often: from every
 * 17 ms down to every 80-100 ms within a second, however little there is to do (screen recordings, December 2026).
 * Gestures the page handles itself, such as the sideways slide, stay at full speed. So the canvas has
 * touch-action: none there, and this moves the page and lets it roll on the way iOS does. The same goes for the sheet
 * on top of the device's screen (`stage`, ui/page.js), except for parts marked data-own-touch, which want the finger
 * for themselves. The content below scrolls natively as ever.
 */
const START_PX = 8; // as in core/input.js, which takes the sideways drags
const DOMINANCE = 1.2;
const DECAY = 0.998; // speed left after each millisecond: the normal deceleration of iOS
const SAMPLE_MS = 80; // the speed on letting go is taken from the last bit of the movement
const REST = 0.02; // px per ms

/**
 * @param {{
 *   canvas: HTMLCanvasElement,
 *   stage: HTMLElement,
 *   addTicker: (fn: (dt: number, now: number) => any) => () => void,
 *   canSwitch: () => boolean, sideways drags belong to the carousel
 *   onStart?: () => void,
 * }} opts
 */
export function createPan({ canvas, stage, addTicker, canSwitch, onStart }) {
  /** @type {{ id: number, x: number, y: number, from: number, on: boolean, samples: [number, number][] } | null} */
  let finger = null;
  /** @type {(() => void) | null} */
  let rolling = null;

  const scrollTo = (top) => window.scrollTo({ top, behavior: 'instant' });
  const touchOf = (list) => Array.from(list).find((t) => t.identifier === finger?.id);

  function stop() {
    rolling?.();
    rolling = null;
  }

  function roll(speed) {
    let v = speed;
    let y = window.scrollY;
    rolling = addTicker((dt) => {
      const ms = dt * 1000;
      const left = DECAY ** ms;
      y += (v * (left - 1)) / Math.log(DECAY); // distance covered while slowing down
      v *= left;
      scrollTo(y);
      const end = document.documentElement.scrollHeight - window.innerHeight;
      if (Math.abs(v) > REST && y > 0 && y < end) return true;
      rolling = null;
      return false;
    });
  }

  function onTouchStart(e) {
    stop(); // a finger put down anywhere holds the page
    finger = null;
    if (e.touches.length !== 1) return;
    if (e.target !== canvas && !(stage.contains(e.target) && !e.target.closest('[data-own-touch]'))) return;
    const t = e.touches[0];
    finger = { id: t.identifier, x: t.clientX, y: t.clientY, from: 0, on: false, samples: [] };
  }

  function onTouchMove(e) {
    const t = finger && touchOf(e.touches);
    if (!t) return;
    if (!finger.on) {
      // A wheel, ring or paddle is in the hand (core/picker.js, devices/ipod.js)
      if (canvas.dataset.wheelActive === '1') {
        finger = null;
        return;
      }
      const [ax, ay] = [Math.abs(t.clientX - finger.x), Math.abs(t.clientY - finger.y)];
      if (Math.max(ax, ay) < START_PX) return;
      if (ax > ay * DOMINANCE) {
        if (canSwitch()) finger = null; // the carousel's
        return;
      }
      finger.on = true;
      finger.y = t.clientY;
      finger.from = window.scrollY;
      onStart?.();
    }
    const now = performance.now();
    finger.samples.push([now, t.clientY]);
    while (now - finger.samples[0][0] > SAMPLE_MS) finger.samples.shift();
    scrollTo(finger.from + finger.y - t.clientY);
  }

  function onTouchEnd(e) {
    if (!finger || !touchOf(e.changedTouches)) return;
    const { on, samples } = finger;
    finger = null;
    if (!on || e.type === 'touchcancel' || samples.length < 2) return;
    const [[t0, y0], [t1, y1]] = [samples[0], samples[samples.length - 1]];
    if (performance.now() - t1 > SAMPLE_MS || t1 === t0) return; // held still before letting go
    const speed = (y0 - y1) / (t1 - t0);
    if (Math.abs(speed) > REST * 5) roll(speed);
  }

  canvas.style.touchAction = 'none';
  stage.style.touchAction = 'none';
  window.addEventListener('touchstart', onTouchStart, { passive: true });
  window.addEventListener('touchmove', onTouchMove, { passive: true });
  window.addEventListener('touchend', onTouchEnd, { passive: true });
  window.addEventListener('touchcancel', onTouchEnd, { passive: true });
  window.addEventListener('wheel', stop, { passive: true });

  return {
    /** The page is being put somewhere else, such as back to the top. */
    stop() {
      stop();
      finger = null;
    },
  };
}
