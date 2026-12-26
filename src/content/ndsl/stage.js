import { choicesHtml, starHtml } from './letters.js';

const ARRIVED = 0.985; // progress at which the menu slashes in, when the camera has all but come to rest

/**
 * The menu on the enlarged upper screen: beside the title card, or below it in an upright window, where the DS has
 * its lower screen. The title card itself is still the DS's own picture.
 * @param {import('../../ui/page.js').PageContext} ctx
 */
export function createStage({ stage, lang, place, bus, device }, { text, onChoose, onShelf }) {
  const el = document.createElement('div');
  el.className = 'nds nds-stage';
  el.lang = lang === 'zh' ? 'zh-CN' : 'en';
  el.innerHTML = `<div class="nds-panel"><i></i><i></i><i></i></div>
    <div class="nds-stars">${starHtml()}${starHtml()}</div>
    <div class="nds-menu" role="group" aria-label="${text.categories}">${choicesHtml(lang)}</div>
    <button type="button" class="nds-down"><span>${text.shelf}<svg viewBox="0 0 20 20" aria-hidden="true"><path fill="currentColor" d="M7 0h6v8h7L10 20 0 8h7Z"/></svg></span></button>`;
  stage.append(el);

  function layout() {
    const { left, top, k, w, h, safeHeight } = place();
    const [width, height] = [stage.clientWidth, stage.clientHeight];
    const right = left + 238 * k; // where the panel begins: over half of the emblem
    const below = top + (h - 3) * k; // and where the title card does
    const under = safeHeight - below;
    // A phone held sideways has nothing below, so it is beside even if that is narrow.
    const beside = under < 420 && width - right > (under < 150 ? 200 : 330);
    el.dataset.layout = beside ? 'beside' : 'under';
    const unit = beside ? Math.min(safeHeight * 0.125, (width - right) * 0.23) : Math.min((under - 104) / 2.35, 74, width * 0.16);
    const values = { left, top, right, card: h * k, below, unit: Math.max(38, unit), safe: safeHeight, w: width, h: height };
    for (const [key, v] of Object.entries(values)) el.style.setProperty(`--${key}`, `${v.toFixed(1)}px`);
  }

  el.addEventListener('click', (e) => {
    const button = e.target.closest('button');
    if (!button) return;
    const { index } = button.dataset;
    // Once more on the chosen one goes on to its shelf.
    if (index === undefined || Number(index) === device.library.selected) onShelf();
    else onChoose(Number(index));
  });

  const offEnter = bus.on('enter:progress', ({ p }) => el.classList.toggle('is-in', p >= ARRIVED));
  layout();
  window.addEventListener('resize', layout);
  return {
    el,
    dispose() {
      offEnter();
      window.removeEventListener('resize', layout);
    },
  };
}
