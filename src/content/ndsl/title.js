import { HIDDEN, TITLE_MS } from '../../devices/ndsl-screens.js';

const STEPS = 32; // pictures the browser moves between
const SPRAY = [['neon', -150, -70, 26], ['blue', -110, 90, 34], ['neon', 40, 120, 18], ['paper', 150, -100, 22], ['blue', 170, 40, 28], ['neon', 90, -120, 14]];
const DEG = Math.PI / 180;

/**
 * A new title on the enlarged screen. It is the DS's own drawing, but while it comes in each of its parts is a layer
 * moved by the graphics chip, so the large canvas below is painted only twice: without a title once the ink covers it,
 * and with the new one when all parts lie where the canvas has them.
 * @param {import('../../ui/page.js').PageContext} ctx @param {HTMLElement} host
 */
export function createTitle({ place, device: { library } }, host) {
  let timer = 0;
  let raf = 0;
  /** @type {Animation[]} */
  let running = [];

  function stop() {
    clearTimeout(timer);
    cancelAnimationFrame(raf);
    for (const a of running) a.cancel();
    running = [];
    host.replaceChildren();
  }

  /** @param {any} part from devices/ndsl-screens.js */
  function layer(part, { left, top, k, ky }, dpr) {
    const [cos, sin] = [Math.abs(Math.cos(part.turn * DEG)), Math.abs(Math.sin(part.turn * DEG))];
    const [w, h] = [part.w * cos + part.h * sin, part.w * sin + part.h * cos];
    // From whole pixels to whole pixels, so that the browser has nothing to smooth.
    const [x, y] = [Math.floor(left + (part.x - w) * k) - 1, Math.floor(top + (part.y - h) * ky) - 1];
    const [wide, high] = [Math.ceil(2 * w * k) + 3, Math.ceil(2 * h * ky) + 3];
    const canvas = document.createElement('canvas');
    canvas.width = wide * dpr;
    canvas.height = high * dpr;
    const g = canvas.getContext('2d');
    g.setTransform(k * dpr, 0, 0, ky * dpr, (left - x) * dpr, (top - y) * dpr);
    g.translate(part.x, part.y);
    g.rotate(part.turn * DEG);
    part.draw(g);
    canvas.style.cssText = `left:${x}px;top:${y}px;width:${wide}px;height:${high}px;transform-origin:${left + part.x * k - x}px ${top + part.y * ky - y}px`;
    host.append(canvas);
    running.push(canvas.animate(Array.from({ length: STEPS + 1 }, (_, i) => {
      const [dx, dy, turn, sx, sy] = part.pose(i / STEPS);
      return { transform: `translate(${(dx * k).toFixed(2)}px,${(dy * k).toFixed(2)}px) rotate(${(part.turn + turn).toFixed(2)}deg) scale(${Math.max(0, sx).toFixed(4)},${Math.max(0, sy).toFixed(4)}) rotate(${-part.turn}deg)` };
    }), { duration: TITLE_MS, fill: 'both' }));
  }

  /** Drops that fly off when the ink hits. */
  function spray({ left, top, k }) {
    for (const [color, dx, dy, size] of SPRAY) {
      const drop = document.createElement('i');
      drop.style.cssText = `left:${left + 112 * k}px;top:${top + 118 * k}px;--size:${size * k * 0.5}px;background:var(--${color})`;
      host.append(drop);
      running.push(drop.animate([
        { transform: 'translate(0,0) scale(0)', easing: 'cubic-bezier(.1,.7,.4,1)' },
        { transform: `translate(${dx * k}px,${dy * k - 10 * k}px) scale(1.1)`, offset: 0.5, easing: 'cubic-bezier(.6,0,.9,.5)' },
        { transform: `translate(${dx * k * 1.15}px,${(dy + 60) * k}px) scale(0)` },
      ], { duration: 620, delay: 130, fill: 'both' }));
    }
  }

  library.player = (_, moves) => {
    stop();
    if (!moves) {
      library.setBare(false);
      return;
    }
    const spot = place(true);
    const dpr = Math.min(window.devicePixelRatio || 1, 3); // as in ui/screenlayer.js
    for (const part of library.parts()) layer(part, spot, dpr);
    spray(spot);
    timer = window.setTimeout(() => library.setBare(true), TITLE_MS * HIDDEN);
    running[0].finished.then(() => {
      library.setBare(false);
      // One frame to paint it, and one more to be sure
      raf = requestAnimationFrame(() => { raf = requestAnimationFrame(() => { raf = requestAnimationFrame(stop); }); });
    }, () => {});
  };

  return {
    /** The camera is leaving: the DS shows its own picture again. */
    finish() {
      if (!running.length) return;
      stop();
      library.setBare(false);
    },
    dispose() {
      stop();
      library.player = null;
    },
  };
}
