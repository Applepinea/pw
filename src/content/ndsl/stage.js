import { drips, halftone, waves } from '../../devices/ndsl-ink.js';
import { choicesHtml, palettesHtml, starHtml } from './letters.js';
import { createTitle } from './title.js';

const ARRIVED = 0.985; // progress at which the menu comes in, when the camera has all but come to rest
const BACK = [0.8, 0.05]; // below this h, and after so much of a turn back, it goes out again
const PALETTES = 40; // px below the menu in an upright window, for the choice of colours
const REST_MS = 260; // a visitor who then stays after all gets it back

/**
 * The menu on the enlarged upper screen: beside the title card, or below it in an upright window, where the DS has
 * its lower screen. The title card itself is still the DS's own picture.
 * @param {import('../../ui/page.js').PageContext} ctx
 */
export function createStage(ctx, { text, onChoose, onShelf }) {
  const { stage, lang, place, bus, device } = ctx;
  const el = document.createElement('div');
  el.className = 'nds nds-stage';
  el.lang = lang === 'zh' ? 'zh-CN' : 'en';
  el.innerHTML = `<div class="nds-stars">${starHtml()}${starHtml()}</div>
    <div class="nds-title" aria-hidden="true"></div>
    <div class="nds-panel" aria-hidden="true"></div>
    <div class="nds-menu" role="group" aria-label="${text.categories}">${choicesHtml(lang)}</div>
    ${palettesHtml(lang, text.palettes)}
    <button type="button" class="nds-down"><span>${text.shelf}<svg viewBox="0 0 20 20" aria-hidden="true"><path fill="currentColor" d="M7 0h6v8h7L10 20 0 8h7Z"/></svg></span></button>`;
  stage.append(el);
  const panel = el.querySelector('.nds-panel');

  /** Black, white and blue ink from the right, each a little behind the other, and what then runs down from the blue. */
  function flood(beside, { right, below, unit, width, height, safeHeight }) {
    const size = Math.max(24, Math.min(width, height) * 0.05);
    const far = width + 90;
    const sheet = (out) => {
      if (beside) {
        const [x0, x1, y0, y1] = [right + 96 - out, right - 12 - out * 1.3, safeHeight * 0.948 + out * 0.8, safeHeight * 0.88 + out * 0.8];
        return `M${x0} -40${waves(21, x0, -40, x1, y0, height / 5)}L${far} ${y1}V-40Z`;
      }
      const [y0, y1] = [below + 20 - out, below + unit * 2.35 + PALETTES + 40 + out];
      return `M-90 ${y0 + 8}${waves(8, -90, y0 + 8, far, y0 - 14, width / 4)}V${y1 - 14}L-90 ${y1 + 8}Z`;
    };
    const long = size * 2.4;
    const [x0, x1, y0, y1] = beside ? [right - 6, far, safeHeight * 0.948, safeHeight * 0.88] : [-90, far, below + unit * 2.35 + PALETTES + 48, below + unit * 2.35 + PALETTES + 26];
    const dots = beside ? [right + 90, -10, width - right - 90, height * 0.5] : [width * 0.3, below + 6, width * 0.7, unit * 2];
    const svg = (cls, body) => `<svg class="${cls}">${body}</svg>`;
    panel.innerHTML = svg('is-ink', `<path d="${sheet(beside ? 34 : 17)}"/>`) + svg('is-paper', `<path d="${sheet(beside ? 18 : 9)}"/>`)
      + svg('is-blue', `<path d="${sheet(0)}"/><path class="is-dots" transform="translate(${dots[0]} ${dots[1]})" d="${halftone(dots[2], dots[3], 15, (x, y) => x * 1.1 - y * 1.05)}"/>`)
      + `<div class="is-run" style="--long:${long}px">${svg('', `<path d="M${x0 + 26} ${y0 - long - 6}L${x0 + 26} ${y0 - 4}${drips(14, x0 + 26, y0 - 4, x1, y1 - 4, size)}V${y1 - long - 6}Z"/>`)}</div>`;
  }

  function layout() {
    const { left, top, k, w, h, safeHeight } = place();
    const [width, height] = [stage.clientWidth, stage.clientHeight];
    const right = left + 238 * k; // where the panel begins: over half of the emblem
    const below = top + (h - 3) * k; // and where the title card does
    const under = safeHeight - below;
    // A phone held sideways has nothing below, so it is beside even if that is narrow.
    const beside = under < 420 && width - right > (under < 150 ? 200 : 330);
    el.dataset.layout = beside ? 'beside' : 'under';
    const unit = Math.max(38, beside ? Math.min(safeHeight * 0.125, (width - right) * 0.23) : Math.min((under - 112 - PALETTES) / 2.35, 74, width * 0.16));
    const values = { palettes: PALETTES, left, top, right, card: h * k, below, unit, safe: safeHeight, w: width, h: height };
    for (const [key, v] of Object.entries(values)) el.style.setProperty(`--${key}`, `${v.toFixed(1)}px`);
    flood(beside, { right, below, unit, width, height, safeHeight });
  }

  el.addEventListener('click', (e) => {
    const button = e.target.closest('button');
    if (!button) return;
    const { index, paletteId } = button.dataset;
    if (paletteId) {
      device.library.setPalette(Number(paletteId) - 1);
      return;
    }
    // Once more on the chosen one goes on to its shelf.
    if (index === undefined || Number(index) === device.library.selected) onShelf();
    else onChoose(Number(index));
  });

  const title = createTitle(ctx, el.querySelector('.nds-title'));

  // Everything leaves while the screen still stands (`enter:hold`), so that it is seen to go before the camera moves.
  let arrived = !stage.inert;
  let leaving = false;
  let [last, turn, back, timer] = [0, 0, false, 0];
  const sync = () => el.classList.toggle('is-in', arrived && !leaving);
  const offHold = bus.on('enter:hold', ({ h }) => {
    if (h < last !== back) {
      back = !back;
      turn = last;
    }
    last = h;
    if (back && h < BACK[0] && turn - h > BACK[1]) leaving = true;
    else if (!back && h - turn > BACK[1]) leaving = false;
    clearTimeout(timer);
    if (leaving) timer = window.setTimeout(() => { leaving = false; sync(); }, REST_MS);
    sync();
  });
  const offEnter = bus.on('enter:progress', ({ p }) => {
    arrived = p >= ARRIVED;
    if (!arrived) {
      clearTimeout(timer);
      leaving = false;
      title.finish();
    }
    sync();
  });
  layout();
  sync();
  window.addEventListener('resize', layout);
  return {
    el,
    dispose() {
      clearTimeout(timer);
      offHold();
      offEnter();
      title.dispose();
      window.removeEventListener('resize', layout);
    },
  };
}
