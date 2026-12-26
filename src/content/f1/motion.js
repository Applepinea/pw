/** Movements of the page. All of them are transform and opacity only, so that phones can run them off the main thread. */
export const OUT = 'cubic-bezier(0.16, 1, 0.3, 1)';
const IN = 'cubic-bezier(0.5, 0.1, 0.9, 0.5)';
const SWAP = 'cubic-bezier(0.6, 0, 0.1, 1)';

/** @typedef {{ done: Promise<boolean>, cancel: () => void }} Move done: whether it came to its end */

/** @param {Animation[]} anims @returns {Move} */
const move = (anims) => ({
  done: Promise.all(anims.map((a) => a.finished)).then(() => true, () => false),
  cancel: () => anims.forEach((a) => a.cancel()),
});

/**
 * Parts come from their place `away` or go there, one after another.
 * @param {Element[]} els in the order they go @param {'in' | 'out'} way
 * @param {{ away: string, step?: number, wait?: number, duration?: number }} opts
 */
function shift(els, way, { away, step = 30, wait = 0, duration = way === 'in' ? 560 : 240 }) {
  const [gone, here] = [{ transform: away, opacity: 0 }, { transform: 'none', opacity: 1 }];
  return move(els.map((el, i) => el.animate(way === 'in' ? [gone, here] : [here, gone], {
    duration, delay: wait + i * step, easing: way === 'in' ? OUT : IN, fill: 'both',
  })));
}

/**
 * How a block finds its place in the wall: it comes up from below the surface, goes a little too far, sinks back, and
 * is flush at the end. @param {number} u 0 to 1 @param {number} deep in pixels, where it begins @param {number} beat
 */
export function swing(u, deep, beat = 8) {
  const z = -deep * Math.exp(-2.7 * u) * Math.cos(beat * u) * (1 - u * u);
  return z > 0 ? z * 0.6 : z;
}

const DEEP = 260;
const UP = Array.from({ length: 17 }, (_, i) => ({
  transform: `perspective(1100px) translateZ(${swing(i / 16, DEEP).toFixed(1)}px)`, opacity: Math.min(1, i / 5),
}));

/** Blocks sink into the wall and are gone, or come up out of it. Options as in shift(). */
export const recede = (els, way, opts = {}) => (way === 'out'
  ? shift(els, 'out', { away: `perspective(1100px) translateZ(${-DEEP}px)`, ...opts })
  : move(els.map((el, i) => el.animate(UP, { duration: opts.duration ?? 900, delay: (opts.wait ?? 0) + i * (opts.step ?? 30), fill: 'both' }))));

/** A wave goes through the wall. @param {Element[]} els @param {(el: Element) => number} far how far away one is, in pixels */
export const ripple = (els, far) => move(els.map((el) => {
  const d = far(el);
  const z = (v) => ({ transform: `perspective(1100px) translateZ(${v * Math.max(0.12, 1 - d / 900)}px)` });
  return el.animate([z(0), z(-70), z(26), z(-8), z(0)], { duration: 900, delay: d * 0.7, easing: 'ease-in-out' });
}));

/**
 * A tile turns like a box: the side that is seen leaves to the right, the next one follows from the left.
 * @param {HTMLElement} tile @returns {Move}
 */
export function turnBox(tile) {
  const body = tile.querySelector('.f1-body');
  const sides = [...tile.querySelectorAll('.f1-face')];
  if (tile.classList.contains('is-turned')) sides.reverse();
  const half = tile.offsetWidth / 2;
  tile.style.setProperty('--half', `${half}px`);
  tile.classList.add('is-boxed');
  sides[1].classList.add('is-next');
  const time = { duration: 1050, easing: 'cubic-bezier(0.45, 0, 0.15, 1)', fill: 'both' };
  const shades = sides.map((side) => { const el = document.createElement('i'); el.className = 'f1-dusk'; side.append(el); return el; });
  const run = move([
    body.animate([{ transform: `translateZ(${-half}px) rotateY(0deg)` }, { transform: `translateZ(${-half}px) rotateY(90deg)` }], time),
    ...shades.map((el, i) => el.animate([{ opacity: i * 0.8 }, { opacity: (1 - i) * 0.8 }], time)),
  ]);
  const done = run.done.then((ended) => {
    if (ended) tile.classList.toggle('is-turned');
    tile.classList.remove('is-boxed');
    sides[1].classList.remove('is-next');
    shades.forEach((el) => el.remove());
    run.cancel();
    return ended;
  });
  return { done, cancel: run.cancel };
}

/** Lines of text rise into their place, and sink out of it. */
export const rise = (els, way, opts = {}) => shift(els, way, { away: 'translateY(22px)', ...opts });

/** What a tile, a row of the list and a project's page have in common: the panel, the coloured bar and the name */
const COMMON = ['.f1-plane', '.f1-mark', '.f1-title'];

/** @param {Element} el @returns {{ rect: DOMRect, font: number, opacity: number }[]} where these three are */
export function placesOf(el) {
  const face = el.querySelector(el.classList.contains('is-turned') ? '.f1-face.is-back' : '.f1-face') || el;
  return COMMON.map((name) => {
    const part = face.querySelector(name) || el.querySelector(name);
    const { fontSize, opacity } = getComputedStyle(part);
    return { rect: part.getBoundingClientRect(), font: parseFloat(fontSize), opacity: Number(opacity) };
  });
}

/**
 * The three fly between a tile or a row and the project's page. It is always those of the page that are moved.
 * @param {HTMLElement} view the project's page @param {ReturnType<typeof placesOf>} other their places on the tile or row
 * @param {'in' | 'out'} way
 */
export function fly(view, other, way) {
  const here = placesOf(view);
  return move(COMMON.map((name, i) => {
    const [to, from] = [here[i].rect, other[i].rect];
    // The name keeps its shape and is lined up at its first letter. The other two are plain areas.
    const s = other[i].font / here[i].font;
    const [sx, sy] = i === 2 ? [s, s] : [from.width / to.width, from.height / to.height];
    const x = from.left - to.left + (to.width * (sx - 1)) / 2;
    const y = from.top - to.top + (to.height * (sy - 1)) / 2;
    const ends = [
      { transform: `translate(${x}px, ${y}px) scale(${sx}, ${sy})`, opacity: other[i].opacity },
      { transform: 'none', opacity: here[i].opacity },
    ];
    return view.querySelector(name).animate(way === 'in' ? ends : ends.reverse(), {
      duration: way === 'in' ? 760 : 620, easing: SWAP, fill: 'both',
    });
  }));
}

/** @param {Element[]} els @param {'in' | 'out'} way */
export function fade(els, way, { wait = 0, duration = 180 } = {}) {
  const [from, to] = way === 'in' ? [0, 1] : [1, 0];
  return move(els.map((el) => el.animate([{ opacity: from }, { opacity: to }], { duration, delay: wait, fill: 'both' })));
}

/**
 * Text whose digits can roll into place like a counter: above each stand the three before it (style.css). Only the real
 * ones are part of the text. @param {string} text already safe for HTML, without entities that contain digits
 */
export const digits = (text) => text.replace(/\d/g, (d) => {
  const before = [3, 2, 1].map((n) => (Number(d) + 10 - n) % 10).join('&#10;');
  return `<span class="f1-d"><i data-d="${before}">${d}</i></span>`;
});

/** @param {Element[]} els the `i` in what digits() has made */
export const roll = (els, { wait = 0, step = 24, duration = 820 } = {}) => move(els.map((el, i) => el.animate(
  [{ transform: 'translateY(400%)' }, { transform: 'translateY(0%)' }],
  { duration, delay: wait + i * step, easing: OUT, fill: 'both' },
)));

/**
 * Tiles sink into the wall while pressed, a little more under the finger. The size is read once, on the press.
 * @param {HTMLElement} root @param {string} selector @param {() => boolean} isStill
 * @returns {() => void} stop listening
 */
export function tilt(root, selector, isStill) {
  /** @type {{ el: HTMLElement, x: number, y: number } | null} */
  let held = null;
  function release() {
    if (held) held.el.style.transform = '';
    held = null;
  }
  function down(e) {
    release();
    const el = e.target.closest(selector);
    if (!el || isStill() || e.button) return;
    const r = el.getBoundingClientRect();
    const [x, y] = [(e.clientX - r.left) / r.width - 0.5, (e.clientY - r.top) / r.height - 0.5];
    held = { el, x: e.clientX, y: e.clientY };
    const lean = Math.min(1, 200 / Math.max(r.width, r.height)); // the same depth at the edge for wide ones
    el.style.transform = `perspective(1000px) rotateX(${-y * 8 * lean}deg) rotateY(${x * 8 * lean}deg) translateZ(-36px)`;
  }
  const slip = (e) => { if (held && Math.hypot(e.clientX - held.x, e.clientY - held.y) > 8) release(); };
  const on = [['pointerdown', down], ['pointermove', slip], ['pointerup', release], ['pointercancel', release], ['pointerleave', release]];
  for (const [type, fn] of on) root.addEventListener(type, fn, { passive: true });
  return () => { for (const [type, fn] of on) root.removeEventListener(type, fn); };
}
