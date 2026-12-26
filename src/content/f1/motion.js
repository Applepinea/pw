/** Movements of Windows Phone, all of them transform and opacity only, so that phones can run them off the main thread. */
export const OUT = 'cubic-bezier(0.1, 0.9, 0.2, 1)';
export const IN = 'cubic-bezier(0.7, 0, 1, 0.5)';

/** @param {Animation[]} anims @returns {Promise<boolean>} whether they came to their end */
const ended = (anims) => Promise.all(anims.map((a) => a.finished)).then(() => true, () => false);

/**
 * Turnstile: the parts of a page swing around its left edge one after another, like pages of a book.
 * @param {HTMLElement[]} els in the order they go @param {'in' | 'out'} way
 * @returns {{ done: Promise<boolean>, cancel: () => void }}
 */
export function turnstile(els, way, { step = 28 } = {}) {
  const lefts = els.map((el) => el.getBoundingClientRect().left);
  const anims = els.map((el, i) => {
    el.style.transformOrigin = `${-lefts[i]}px 50%`;
    const away = way === 'in' ? 'perspective(1400px) rotateY(-70deg)' : 'perspective(1400px) rotateY(55deg)';
    const [flat, gone] = [{ transform: 'perspective(1400px) rotateY(0deg)', opacity: 1 }, { transform: away, opacity: 0 }];
    return el.animate(way === 'in' ? [gone, flat] : [flat, gone], {
      duration: way === 'in' ? 340 : 170, delay: i * step, easing: way === 'in' ? OUT : IN, fill: 'both',
    });
  });
  const cancel = () => {
    anims.forEach((a) => a.cancel());
    els.forEach((el) => { el.style.transformOrigin = ''; });
  };
  return { done: ended(anims), cancel };
}

/**
 * Continuum: something that is part of both pages flies from its old place to its new one.
 * @param {[Element, DOMRect][]} pairs the element at its new place, and where it was
 */
export function fly(pairs, duration = 360) {
  const now = pairs.map(([el]) => el.getBoundingClientRect());
  const anims = pairs.map(([el, was], i) => {
    const to = now[i];
    const move = `translate(${was.left + was.width / 2 - to.left - to.width / 2}px, ${was.top + was.height / 2 - to.top - to.height / 2}px)`;
    return el.animate(
      [{ transform: `${move} scale(${was.width / to.width}, ${was.height / to.height})` }, { transform: 'none' }],
      { duration, easing: OUT, fill: 'backwards' },
    );
  });
  return { done: ended(anims), cancel: () => anims.forEach((a) => a.cancel()) };
}

/** @param {Element[]} els @param {'in' | 'out'} way in: late, when what they stand on has arrived */
export function fade(els, way) {
  const [from, to] = way === 'in' ? [0, 1] : [1, 0];
  const anims = els.map((el) => el.animate([{ opacity: from }, { opacity: to }], { duration: 120, delay: way === 'in' ? 190 : 0, fill: 'both' }));
  return { done: ended(anims), cancel: () => anims.forEach((a) => a.cancel()) };
}

/**
 * Tiles lean towards the finger while pressed. The size is read once, on the press.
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
    el.style.transform = `perspective(900px) rotateX(${-y * 26 * lean}deg) rotateY(${x * 26 * lean}deg) translateZ(-14px)`;
  }
  const move = (e) => { if (held && Math.hypot(e.clientX - held.x, e.clientY - held.y) > 8) release(); };
  const on = [['pointerdown', down], ['pointermove', move], ['pointerup', release], ['pointercancel', release], ['pointerleave', release]];
  for (const [type, fn] of on) root.addEventListener(type, fn, { passive: true });
  return () => { for (const [type, fn] of on) root.removeEventListener(type, fn); };
}
