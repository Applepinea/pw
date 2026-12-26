import { LOGO } from './logo-art.js';

const HIDE_AFTER = 24; // px scrolled down inside a page before the logo leaves; up brings it back at once

/** Whether text on this colour has to be light. @param {string} color #rrggbb */
export function isDark(color) {
  const [r, g, b] = [1, 3, 5].map((k) => parseInt(color.slice(k, k + 2), 16));
  return r * 0.3 + g * 0.59 + b * 0.11 < 128;
}

/** The outline of the letters without their holes: drawn wide behind them, it cuts the logo out like a sticker. */
const HALO = `<g class="logo-halo"><circle cx="41" cy="50" r="18"/>${LOGO.match(/ d="([^"]+)"/)[1].split(/(?=M)/).map((d) => `<path d="${d}"/>`).join('')}</g>`;

/**
 * The logo at the top. A click spins its ball and goes back to the top. Its letters take the colour that can be seen
 * on whatever is behind them: the scene, or the device's screen once that fills the window. Further down a page it
 * takes the page's own `--paper` (#rrggbb), if its styles have one; a page that covers the screen in another colour says
 * so by `--sheet` (and sends `sheet:change`). Pictures and text passing below end at its edge.
 * @param {{
 *   el: HTMLButtonElement, bus: import('../core/bus.js').EventBus, i18n: import('../i18n/index.js').I18n,
 *   onClick: () => void,
 *   getScreenColor: () => string | undefined,
 *   page: HTMLElement,
 *   getPageTop: () => number, scroll position at which the page starts to move
 * }} opts
 */
export function createLogo({ el, bus, i18n, onClick, getScreenColor, page, getPageTop }) {
  el.innerHTML = LOGO.replace('>', `>${HALO}`);
  const ball = el.querySelector('.logo-ball');
  let p = 0;
  let deep = false; // past the first screen of the page
  let spin = null;

  function paint() {
    const own = (name) => getComputedStyle(page).getPropertyValue(name).trim();
    const color = p > 0.8 ? own('--sheet') || (deep && own('--paper')) || getScreenColor() : null;
    el.style.setProperty('--behind', color || 'transparent');
    el.dataset.tone = (color ? isDark(color) : document.documentElement.dataset.theme === 'dark') ? 'light' : 'dark';
  }

  function label() {
    el.setAttribute('aria-label', i18n.t('logo.label'));
  }

  el.addEventListener('click', () => {
    spin?.cancel();
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      spin = ball.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(1080deg)' }], { duration: 1500, easing: 'cubic-bezier(.12,.6,.2,1)' });
    }
    onClick();
  });

  let last = 0;
  window.addEventListener('scroll', () => {
    const y = window.scrollY;
    if (deep !== y > getPageTop() + window.innerHeight) {
      deep = !deep;
      paint();
    }
    if (y <= getPageTop() || y < last) el.classList.remove('is-away');
    else if (y - last < HIDE_AFTER) return; // add small steps up
    else el.classList.add('is-away');
    last = y;
  }, { passive: true });

  bus.on('enter:progress', (e) => {
    const before = p > 0.8;
    p = e.p;
    if (before !== p > 0.8) paint();
  });
  for (const type of ['theme:change', 'settings:change', 'device:ready', 'sheet:change']) bus.on(type, paint);
  bus.on('lang:change', label);
  label();
  paint();
}
