import { CATEGORIES, NAMES, unitOf } from '../../devices/ndsl-style.js';
import { FORMATS } from './formats.js';
import { escape, pick } from './cover.js';
import { cutHtml, emblemHtml } from './letters.js';
import { objectHtml } from './object.js';
import { nameOf, platformOf, platformsHtml } from './platforms.js';
import library from './library.json';

const COLUMNS = [[1180, 5], [900, 4], [620, 3], [0, 2]]; // from this width on, so many side by side
const SORTED = { games: 'platforms', music: 'media' }; // the categories with buttons for one kind only, and what those are called
const SINK_MS = 270; // what stands on the shelf is gone (style.css)
const SETTLE_MS = 700;
const FIRST = 2; // rows that are built right away and stay, so nothing is built during the camera move

const known = (item) => item.id && FORMATS[item.format];

/**
 * The shelf of one category: rows of objects standing on planks. Only rows near the window hold real objects.
 * Games can be narrowed down to one console, music to records, tapes or discs.
 * @param {{ el: HTMLElement, lang: 'zh' | 'en', text: Record<string, string>, isStill: () => boolean, onPick: (item: any, button: HTMLElement) => void }} opts
 */
export function createShelf({ el, lang, text, isStill, onPick }) {
  let shown = -1;
  let columns = 0;
  let platform = ''; // '': all
  let sinking = 0;
  let settling = 0;
  /** @type {Map<Element, any[]>} */
  const rows = new Map();

  function build(row, on) {
    if (Boolean(row.dataset.built) === on) return;
    if (on) row.dataset.built = '1';
    else delete row.dataset.built;
    const items = rows.get(row);
    row.querySelectorAll('.nds-obj').forEach((o, i) => { o.innerHTML = on ? objectHtml(items[i], { lang }) : ''; });
    // Names far away are not drawn, but searching the page still finds them.
    row.querySelectorAll('.nds-tag').forEach((tag) => (on ? tag.removeAttribute('hidden') : tag.setAttribute('hidden', 'until-found')));
  }

  // Hundreds of rows: whatever is far away costs next to nothing (style.css), and is not asked whether it is seen.
  const near = new IntersectionObserver((list) => {
    for (const { target, isIntersecting, boundingClientRect: { top } } of list) {
      if (!rows.has(target)) continue;
      build(target, isIntersecting);
      if (isIntersecting) seen.observe(target);
      else {
        seen.unobserve(target);
        target.classList.toggle('is-in', top < 0);
      }
    }
  }, { rootMargin: '70% 0px' });

  // Its things jump up when a row comes in from below, and sink when it leaves that way. What has gone past the top stays.
  const seen = new IntersectionObserver((list) => {
    for (const { target, isIntersecting, boundingClientRect: { top } } of list) target.classList.toggle('is-in', isIntersecting || top < 0);
  }, { rootMargin: '0px 0px -12% 0px' });

  function rowHtml(items) {
    return `<ul class="nds-row">${items.map((item, i) => {
      const { size: [w, h], shelf = 1 } = FORMATS[item.format];
      const title = pick(item.title, lang);
      return `<li style="--i:${i}"><button type="button" class="nds-pick" data-id="${escape(item.id)}" aria-label="${escape(text.pick.replace('{title}', title))}">
        <span class="nds-stand"><span class="nds-obj" style="--ow:${w};--oh:${h};--mm:calc(var(--shelf) * ${shelf})"></span></span>
        <span class="nds-tag" hidden="until-found"><b>${escape(title)}</b><small>${escape(nameOf(item, lang, true))}${item.sample ? `<em>${text.sample}</em>` : ''}</small></span>
      </button></li>`;
    }).join('')}</ul>`;
  }

  const wanted = () => COLUMNS.find(([from]) => window.innerWidth >= from)[1];

  const chosen = () => library[CATEGORIES[shown]].filter((item) => known(item) && (!platform || platformOf(item) === platform));

  /** The planks and what stands on them, below the title and the consoles. The first ones may be there already. */
  function fill(kept = 0) {
    window.clearTimeout(sinking);
    window.clearTimeout(settling);
    sinking = 0;
    columns = wanted();
    near.disconnect();
    seen.disconnect();
    rows.clear();
    const plank = (row) => row.offsetTop + row.offsetHeight;
    const old = [...el.querySelectorAll('.nds-row')];
    const were = old.slice(0, kept).map(plank);
    old.forEach((row) => row.remove());
    const items = chosen();
    const groups = [];
    for (let i = 0; i < items.length; i += columns) groups.push(items.slice(i, i + columns));
    el.style.setProperty('--columns', columns);
    el.querySelector('.nds-head p').innerHTML = `<b>${items.length}</b> ${unitOf(lang, shown, items.length)}`;
    el.insertAdjacentHTML('beforeend', groups.length ? groups.map(rowHtml).join('') : `<div class="nds-row nds-empty"><div class="nds-stand"><i></i><i></i>${cutHtml(text.empty, 1)}<i></i><i></i></div><p class="nds-tag"><b>${text.emptyNote}</b></p></div>`);
    el.querySelectorAll('ul').forEach((row, i) => {
      rows.set(row, groups[i]);
      row.classList.toggle('is-kept', i < kept);
      if (i >= FIRST) near.observe(row);
      else build(row, true);
    });
    for (const part of el.children) if (!rows.has(part) || part.dataset.built) seen.observe(part);
    // Lower or higher boxes: the planks slide to their new height.
    const moves = were.map((y, i) => [el.querySelectorAll('.nds-row')[i], y]).map(([row, y]) => [row, y - plank(row)]);
    for (const [row, y] of moves) if (y) row.animate([{ translate: `0 ${y}px` }, { translate: '0 0' }], { duration: 320, easing: 'cubic-bezier(.2,.9,.3,1)' });
    if (kept) settling = window.setTimeout(() => el.querySelectorAll('.is-kept').forEach((row) => row.classList.remove('is-kept')), SETTLE_MS);
  }

  function show(index) {
    shown = index;
    platform = '';
    el.style.minHeight = '';
    const all = library[CATEGORIES[index]];
    for (const item of all) if (!known(item)) console.warn(`[library] "${item.id}": unknown format "${item.format}"`);
    el.innerHTML = `<header class="nds-head"><h2><i></i><i></i><i></i><span class="sr-only">${NAMES[lang][index]}</span>${cutHtml(NAMES[lang][index], index)}</h2>
      <p aria-live="polite"></p>${emblemHtml(index)}</header>${SORTED[CATEGORIES[index]] ? platformsHtml(all.filter(known), lang, text, text[SORTED[CATEGORIES[index]]]) : ''}`;
    fill();
  }

  /** What stands there sinks, and the console's own games jump up in its place. */
  function narrow(button) {
    if (button.dataset.platform === platform) return;
    platform = button.dataset.platform;
    const line = button.parentElement;
    line.parentElement.classList.add('is-used');
    for (const other of line.parentElement.querySelectorAll('button')) other.setAttribute('aria-pressed', String(other === button));
    const behavior = isStill() ? 'instant' : 'smooth';
    line.scrollTo({ left: button.offsetLeft - (line.clientWidth - button.offsetWidth) / 2, behavior });
    // However few there are, the page stays long enough not to slip from under the finger.
    el.style.minHeight = `${Math.ceil(window.innerHeight - el.getBoundingClientRect().top)}px`;
    if (isStill()) {
      fill();
      return;
    }
    const old = [...el.querySelectorAll('.nds-row')];
    const kept = Math.min(old.length, Math.ceil(chosen().length / columns));
    seen.disconnect();
    old.forEach((row, i) => {
      row.classList.toggle('is-kept', i < kept);
      row.classList.remove('is-in');
    });
    window.clearTimeout(sinking);
    window.clearTimeout(settling);
    sinking = window.setTimeout(() => fill(kept), SINK_MS);
  }

  function onResize() {
    if (shown >= 0 && wanted() !== columns) fill();
  }
  window.addEventListener('resize', onResize);
  el.addEventListener('click', (e) => {
    const platformButton = e.target.closest('[data-platform]');
    if (platformButton) narrow(platformButton);
    const button = e.target.closest('.nds-pick');
    if (!button || sinking) return;
    const row = button.closest('.nds-row');
    onPick(rows.get(row).find((item) => item.id === button.dataset.id), button);
  });

  return {
    show,
    get shown() { return shown; },
    dispose() {
      window.clearTimeout(sinking);
      window.clearTimeout(settling);
      near.disconnect();
      seen.disconnect();
      window.removeEventListener('resize', onResize);
    },
  };
}
