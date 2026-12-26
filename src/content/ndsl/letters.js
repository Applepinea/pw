import { CATEGORIES, EMBLEM, NAMES, cut } from '../../devices/ndsl-style.js';
import { escape } from './cover.js';

/** Cut-out letters as on the DS's screens (devices/ndsl-screens.js), but as text. */
export function cutHtml(word, from = 0) {
  const tall = /[\u2e80-\uffff]/.test(word) ? '' : ' is-latin';
  return `<span class="nds-cut${tall}" aria-hidden="true">${cut(word, from).map(({ ch, box, ink, serif, size, turn, down }) =>
    `<i${serif ? ' class="is-serif"' : ''} style="--box:${box ?? 'transparent'};color:${ink};font-size:${size}em;transform:translateY(${down}em) rotate(${turn}deg)">${escape(ch)}</i>`).join('')}</span>`;
}

export const emblemHtml = (index) => `<svg class="nds-emblem" viewBox="0 0 100 100" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${EMBLEM[index]}"/></svg>`;

const points = (n, radius) => Array.from({ length: n * 2 }, (_, i) => {
  const a = (i * Math.PI) / n - Math.PI / 2;
  return `${(Math.cos(a) * radius(i)).toFixed(1)} ${(Math.sin(a) * radius(i)).toFixed(1)}`;
}).join('L');
const five = (r) => `M${points(5, (i) => (i % 2 ? r * 0.45 : r))}Z`;
/** Stars inside each other, as a pattern on a plain field */
export const starHtml = () => `<svg viewBox="-100 -100 200 200" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${[100, 82, 66, 50, 34].map(five).join('')}"/></svg>`;
/** The torn white star behind an emblem or an object */
export const burstHtml = (n = 15) => {
  const d = `M${points(n, (i) => (i % 2 ? 72 : 90 + 8 * Math.cos(i * 2.4)))}Z`;
  return `<svg class="nds-burst" viewBox="-100 -100 200 200" preserveAspectRatio="none" aria-hidden="true"><path fill="var(--ink)" d="${d}" transform="translate(3 4)"/><path fill="var(--paper)" d="${d}"/></svg>`;
};

/** The four categories as buttons, on the stage and above the shelf. */
export const choicesHtml = (lang) => CATEGORIES.map((key, i) => `<button type="button" class="nds-choice" data-index="${i}" aria-label="${NAMES[lang][i]}">
  <i class="nds-jag"></i><span class="nds-plain" aria-hidden="true">${emblemHtml(i)}<b>${NAMES[lang][i]}</b></span>${cutHtml(NAMES[lang][i], i)}</button>`).join('');
