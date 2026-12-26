import { drips, waves } from '../../devices/ndsl-ink.js';

/**
 * Sheets of ink, each a little larger than the window and with drips along its lower edge, that pour over it from above
 * and run out below. The last one lies on top and hides everything.
 * @param {HTMLElement} host as large as the window
 * @param {string[]} colors one for each sheet, from the first to come to the last
 */
export function createPour(host, colors) {
  const [w, h] = [window.innerWidth, window.innerHeight];
  const size = Math.min(66, Math.max(30, w / 15));
  const swell = size * 1.2; // how far the upper edge wavers
  const all = h + swell * 2 + size * 2.7;
  host.innerHTML = colors.map((color, i) => `<div class="nds-ink" style="top:${-swell}px;height:${all}px"><svg viewBox="-10 0 ${w + 20} ${all}" preserveAspectRatio="none" aria-hidden="true"><path fill="${color}" d="M-10 ${swell / 2}${waves(9 + i, -10, swell / 2, w + 10, swell / 2, size * 3.4)}V${h + swell * 2}${drips(17 + i * 7, w + 10, h + swell * 2, -10, h + swell * 2, size)}Z"/></svg></div>`).join('');
  const sheets = [...host.children];
  let running = [];
  const move = (sheet, from, to, opts) => {
    const a = sheet.animate([{ transform: from }, { transform: to }], { fill: 'both', ...opts });
    running.push(a);
    return a;
  };
  return {
    top: sheets.at(-1),
    /** @returns {Promise<any>} */
    cover: ({ duration = 460, gap = 60, delay = 0 } = {}) => Promise.all(sheets.map((sheet, i) => move(sheet, 'translateY(-100%)', 'none', { duration, delay: delay + i * gap, easing: 'cubic-bezier(.5,.05,.25,1)' }).finished)),
    /** The one on top leaves first. @returns {Promise<any>} */
    drain: ({ duration = 460, gap = 60, delay = 0 } = {}) => Promise.all(sheets.map((sheet, i) => move(sheet, 'none', `translateY(${h + swell}px)`, { duration, delay: delay + (sheets.length - 1 - i) * gap, easing: 'cubic-bezier(.6,0,.6,.7)' }).finished)),
    clear() {
      for (const a of running) a.cancel();
      running = [];
      host.replaceChildren();
    },
  };
}
