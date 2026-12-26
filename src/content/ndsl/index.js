import './style.css';
import './bar.css';
import './stage.css';
import './object.css';
import './item.css';
import './platforms.css';
import './palette-1.css';
import './palette-2.css';
import { FACES, NAMES, STYLE } from '../../devices/ndsl-style.js';
import TEXT from './text.js';
import { burstHtml, choicesHtml, cutHtml, dress } from './letters.js';
import { createPour } from './pour.js';
import { createStage } from './stage.js';
import { createShelf } from './shelf.js';
import { openItem } from './item.js';

const COVERED_MS = 560; // the ink hides the shelf, which is then changed
const DRAIN_MS = 800; // and lets it be seen again
const LATER_MS = 1050; // the shelf is out of sight: change it once the DS's own title has come in

/** The library: four categories of films, music and games as the things they came on. @param {import('../../ui/page.js').PageContext} ctx */
export function mount(ctx) {
  const { page, lang, bus, device, isStill, toPage } = ctx;
  const text = TEXT[lang];
  const el = document.createElement('div');
  el.className = 'nds nds-page';
  el.lang = lang === 'zh' ? 'zh-CN' : 'en';
  el.innerHTML = `<div class="nds-bar" role="group" aria-label="${text.categories}">${choicesHtml(lang)}</div>
    <div class="nds-tape" aria-hidden="true"><span>${Array.from({ length: 12 }, () => `${NAMES.en.join(' ★ ')} ★ `).join('')}</span></div>
    <section class="nds-shelf"></section><div class="nds-wipe" aria-hidden="true" hidden></div>`;
  page.append(el);
  const [bar, shelfEl, wipeEl] = ['.nds-bar', '.nds-shelf', '.nds-wipe'].map((q) => el.querySelector(q));

  let item = null;
  const shelf = createShelf({
    el: shelfEl, lang, text, isStill,
    onPick(chosen, button) {
      item ??= openItem({ item: chosen, button, host: el, lang, text, isStill, onClosed: () => { item = null; } });
    },
  });
  const stage = createStage(ctx, { text, onChoose: (i) => device.library.select(i), onShelf: () => toPage(el) });

  const roots = [el, stage.el];
  for (const root of roots) {
    dress(root);
    FACES.forEach((face, i) => root.style.setProperty(`--face${i}`, face));
  }

  document.fonts.load('20px "PW Cut T"', '一').catch(() => {}); // before the first name is needed

  let timers = [];
  let pour = null;
  const later = (fn, ms) => timers.push(window.setTimeout(fn, ms));
  const settle = () => {
    timers.forEach(clearTimeout);
    timers = [];
    pour?.clear();
    pour = null;
    wipeEl.hidden = true;
    shelfEl.classList.remove('is-covered');
  };

  /** Ink pours over the window and shouts the name; behind it the shelf is changed. */
  function wipe(index) {
    settle();
    wipeEl.hidden = false;
    shelfEl.classList.add('is-covered');
    pour = createPour(wipeEl, STYLE.wipe);
    const shout = document.createElement('div');
    shout.className = 'nds-shout';
    shout.innerHTML = burstHtml() + cutHtml(NAMES[lang][index], index);
    pour.top.append(shout);
    pour.cover().catch(() => {}); // another choice came first
    shout.querySelector('.nds-burst').animate([{ transform: 'scale(0) rotate(-120deg)' }, { transform: 'scale(1.12) rotate(6deg)', offset: 0.6 }, { transform: 'none' }], { duration: 360, delay: 330, easing: 'cubic-bezier(.2,.8,.4,1)', fill: 'backwards' });
    shout.querySelectorAll('.nds-cut i').forEach((letter, i, { length }) => letter.animate(
      [{ transform: 'scale(3.4)', opacity: 0 }, { transform: 'scale(3.3)', opacity: 1, offset: 0.02 }, { transform: 'scale(1.2,.8)', offset: 0.5 }, { transform: 'scale(.94,1.07)', offset: 0.75 }, { transform: 'none' }],
      { duration: 340, delay: 400 + (i * 160) / length, easing: 'ease-in', fill: 'backwards' },
    ));
    later(() => {
      shelf.show(index);
      if (bar.classList.contains('is-stuck')) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY, behavior: 'instant' });
    }, COVERED_MS);
    later(() => {
      later(() => shelfEl.classList.remove('is-covered'), 160);
      pour.drain().then(settle, () => {});
    }, DRAIN_MS);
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
      later(() => shelf.show(selected), seen ? 0 : LATER_MS);
    }
  }

  bar.addEventListener('click', (e) => {
    const button = e.target.closest('.nds-choice');
    if (button) device.library.select(Number(button.dataset.index), false);
  });

  // The bar moves up into the logo's place while that is away (bar.css), but only once it is held at the top.
  // Asked of the place where it stands by itself: the bar moves, and a jump could then go unnoticed.
  const place = document.createElement('i');
  place.style.cssText = 'position:absolute;width:1px;height:1px';
  bar.before(place);
  const stuck = new IntersectionObserver((list) => bar.classList.toggle('is-stuck', !list.at(-1).isIntersecting), {
    rootMargin: `-${Math.ceil(parseFloat(getComputedStyle(bar).top)) + 1}px 0px 1000000px`, // however far below still counts
  });
  stuck.observe(place);

  const offPalette = bus.on('settings:change', ({ key }) => {
    if (key !== 'palette') return;
    roots.forEach(dress);
    for (const b of stage.el.querySelectorAll('[data-palette-id]')) b.setAttribute('aria-pressed', String(b.dataset.paletteId === STYLE.id));
  });
  const offState = bus.on('ndsl:state', update);
  mark(device.library.selected);
  shelf.show(device.library.selected);

  return {
    dispose() {
      offState();
      offPalette();
      settle();
      stuck.disconnect();
      item?.dispose();
      shelf.dispose();
      stage.dispose();
    },
  };
}
