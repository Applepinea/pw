import './style.css';
import './object.css';
import './item.css';
import { COLOR, FAT, SERIF } from '../../devices/ndsl-style.js';
import TEXT from './text.js';
import { choicesHtml } from './letters.js';
import { createStage } from './stage.js';
import { createShelf } from './shelf.js';
import { openItem } from './item.js';

const WIPE_MS = 420;
const LATER_MS = 380; // the shelf is out of sight: change it once the DS's own title has come in

/** The library: four categories of films, music and games as the things they came on. @param {import('../../ui/page.js').PageContext} ctx */
export function mount(ctx) {
  const { page, lang, bus, device, isStill, toPage } = ctx;
  const text = TEXT[lang];
  const el = document.createElement('div');
  el.className = 'nds nds-page';
  el.lang = lang === 'zh' ? 'zh-CN' : 'en';
  el.innerHTML = `<div class="nds-bar" role="group" aria-label="${text.categories}">${choicesHtml(lang)}</div>
    <section class="nds-shelf"></section><div class="nds-wipe" hidden><i></i><i></i><i></i></div>`;
  page.append(el);
  const [bar, shelfEl, wipeEl] = ['.nds-bar', '.nds-shelf', '.nds-wipe'].map((q) => el.querySelector(q));

  let item = null;
  const shelf = createShelf({
    el: shelfEl, lang, text,
    onPick(chosen, button) {
      item ??= openItem({ item: chosen, button, host: el, lang, text, isStill, onClosed: () => { item = null; } });
    },
  });
  const stage = createStage(ctx, { text, onChoose: (i) => device.library.select(i), onShelf: () => toPage(el) });

  for (const root of [el, stage.el]) {
    for (const [name, value] of Object.entries(COLOR)) root.style.setProperty(`--${name}`, value);
    root.style.setProperty('--fat', FAT);
    root.style.setProperty('--serif', SERIF);
  }

  let timer = 0;
  let running = [];
  const settle = () => {
    clearTimeout(timer);
    for (const a of running) a.cancel();
    running = [];
    wipeEl.hidden = true;
  };

  /** Slanted bands sweep over the window; behind them the shelf is changed. */
  function wipe(index) {
    settle();
    wipeEl.hidden = false;
    running = [...wipeEl.children].map((band, i) => band.animate(
      [{ transform: 'translateX(-150%) skewX(-14deg)' }, { transform: 'translateX(0) skewX(-14deg)', offset: 0.46 }, { transform: 'translateX(0) skewX(-14deg)', offset: 0.56 }, { transform: 'translateX(150%) skewX(-14deg)' }],
      { duration: WIPE_MS - 60, delay: i * 30, easing: 'cubic-bezier(.45,0,.25,1)', fill: 'both' },
    ));
    timer = window.setTimeout(() => {
      shelf.show(index);
      if (bar.classList.contains('is-stuck')) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY, behavior: 'instant' });
    }, WIPE_MS / 2);
    running.at(-1).finished.then(settle, () => {});
  }

  /** @param {number} selected */
  function mark(selected) {
    for (const button of [...bar.children, ...stage.el.querySelectorAll('.nds-choice')]) {
      button.setAttribute('aria-pressed', String(Number(button.dataset.index) === selected));
    }
  }

  function update({ selected }) {
    mark(selected);
    if (selected === shelf.shown) {
      settle();
      return;
    }
    const seen = el.getBoundingClientRect().top < window.innerHeight * 0.9;
    if (seen && !isStill()) wipe(selected);
    else {
      settle();
      timer = window.setTimeout(() => shelf.show(selected), seen ? 0 : LATER_MS);
    }
  }

  bar.addEventListener('click', (e) => {
    const button = e.target.closest('.nds-choice');
    if (button) device.library.select(Number(button.dataset.index), false);
  });

  // The bar moves up into the logo's place while that is away (style.css), but only once it is held at the top.
  const stuck = new IntersectionObserver(([entry]) => bar.classList.toggle('is-stuck', entry.intersectionRatio < 1 && entry.boundingClientRect.top < 200), {
    threshold: 1, rootMargin: `-${Math.ceil(parseFloat(getComputedStyle(bar).top)) + 1}px 0px 0px`,
  });
  stuck.observe(bar);

  const offState = bus.on('ndsl:state', update);
  mark(device.library.selected);
  shelf.show(device.library.selected);

  return {
    dispose() {
      offState();
      settle();
      stuck.disconnect();
      item?.dispose();
      shelf.dispose();
      stage.dispose();
    },
  };
}
