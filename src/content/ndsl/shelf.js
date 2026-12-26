import { CATEGORIES, NAMES, unitOf } from '../../devices/ndsl-style.js';
import { FORMATS } from './formats.js';
import { escape, pick } from './cover.js';
import { cutHtml, emblemHtml } from './letters.js';
import { objectHtml } from './object.js';
import library from './library.json';

const COLUMNS = [[1180, 5], [900, 4], [620, 3], [0, 2]]; // from this width on, so many side by side
const FIRST = 2; // rows that are built right away and stay, so nothing is built during the camera move

const known = (item) => item.id && FORMATS[item.format];
export const nameOf = (item, lang) => pick(FORMATS[item.format].short ?? FORMATS[item.format].name, lang);

/**
 * The shelf of one category: rows of objects standing on planks. Only rows near the window hold real objects.
 * @param {{ el: HTMLElement, lang: 'zh' | 'en', text: Record<string, string>, onPick: (item: any, button: HTMLElement) => void }} opts
 */
export function createShelf({ el, lang, text, onPick }) {
  let shown = -1;
  let columns = 0;
  /** @type {Map<Element, any[]>} */
  const rows = new Map();

  function build(row, on) {
    if (Boolean(row.dataset.built) === on) return;
    if (on) row.dataset.built = '1';
    else delete row.dataset.built;
    const items = rows.get(row);
    row.querySelectorAll('.nds-obj').forEach((o, i) => { o.innerHTML = on ? objectHtml(items[i], { lang }) : ''; });
  }

  const near = new IntersectionObserver((list) => {
    for (const { target, isIntersecting } of list) if (rows.has(target)) build(target, isIntersecting);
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
        <span class="nds-tag"><b>${escape(title)}</b><small>${escape(nameOf(item, lang))}${item.sample ? `<em>${text.sample}</em>` : ''}</small></span>
      </button></li>`;
    }).join('')}</ul>`;
  }

  const wanted = () => COLUMNS.find(([from]) => window.innerWidth >= from)[1];

  function show(index) {
    shown = index;
    columns = wanted();
    near.disconnect();
    seen.disconnect();
    rows.clear();
    const items = library[CATEGORIES[index]].filter((item) => {
      if (!known(item)) console.warn(`[library] "${item.id}": unknown format "${item.format}"`);
      return known(item);
    });
    const groups = [];
    for (let i = 0; i < items.length; i += columns) groups.push(items.slice(i, i + columns));
    el.style.setProperty('--columns', columns);
    el.innerHTML = `<header class="nds-head"><h2><i></i><i></i><i></i><span class="sr-only">${NAMES[lang][index]}</span>${cutHtml(NAMES[lang][index], index)}</h2>
      <p><b>${items.length}</b> ${unitOf(lang, index, items.length)}</p>${emblemHtml(index)}</header>${
      groups.length ? groups.map(rowHtml).join('') : `<div class="nds-row nds-empty"><div class="nds-stand"><i></i><i></i>${cutHtml(text.empty, 1)}<i></i><i></i></div><p class="nds-tag"><b>${text.emptyNote}</b></p></div>`}`;
    el.querySelectorAll('ul').forEach((row, i) => {
      rows.set(row, groups[i]);
      if (i < FIRST) build(row, true);
      else near.observe(row);
    });
    for (const part of el.children) seen.observe(part);
  }

  function onResize() {
    if (shown >= 0 && wanted() !== columns) show(shown);
  }
  window.addEventListener('resize', onResize);
  el.addEventListener('click', (e) => {
    const button = e.target.closest('.nds-pick');
    if (!button) return;
    const row = button.closest('.nds-row');
    onPick(rows.get(row).find((item) => item.id === button.dataset.id), button);
  });

  return {
    show,
    get shown() { return shown; },
    dispose() {
      near.disconnect();
      seen.disconnect();
      window.removeEventListener('resize', onResize);
    },
  };
}
