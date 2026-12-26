import { CATEGORIES, EMBLEM, NAMES, PALETTE_NAMES, STYLE, cut, swatch } from '../../devices/ndsl-style.js';
import { drips, halftone, splat } from '../../devices/ndsl-ink.js';
import { escape } from './cover.js';

/** Cut-out letters as on the DS's screens (devices/ndsl-screens.js), but as text. */
export function cutHtml(word, from = 0) {
  const tall = /[\u2e80-\uffff]/.test(word) ? '' : ' is-latin';
  return `<span class="nds-cut${tall}" aria-hidden="true">${cut(word, from).map(({ ch, look, face, size, turn, down }, i) =>
    `<i class="is-face${face}" style="--n:${i};--box:var(--box${look});color:var(--letter${look});font-size:${size}em;translate:0 ${down}em;rotate:${turn}deg">${escape(ch)}</i>`).join('')}</span>`;
}

export const emblemHtml = (index) => `<svg class="nds-emblem" viewBox="0 0 100 100" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${EMBLEM[index]}"/></svg>`;

const points = (n, radius) => Array.from({ length: n * 2 }, (_, i) => {
  const a = (i * Math.PI) / n - Math.PI / 2;
  return `${(Math.cos(a) * radius(i)).toFixed(1)} ${(Math.sin(a) * radius(i)).toFixed(1)}`;
}).join('L');
const five = (r) => `M${points(5, (i) => (i % 2 ? r * 0.45 : r))}Z`;
/** Stars inside each other, as a pattern on a plain field */
export const starHtml = () => `<svg viewBox="-100 -100 200 200" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${[100, 82, 66, 50, 34].map(five).join('')}"/></svg>`;
/** The white ink behind an object */
export const burstHtml = () => {
  const d = splat(41, 97, 13, 0.62);
  return `<svg class="nds-burst" viewBox="-100 -100 200 200" preserveAspectRatio="none" aria-hidden="true"><path fill="var(--ink)" d="${d}" transform="translate(3 4)"/><path fill="var(--paper)" d="${d}"/></svg>`;
};

/** The four categories as buttons, on the stage and above the shelf. */
export const choicesHtml = (lang) => CATEGORIES.map((key, i) => `<button type="button" class="nds-choice" data-index="${i}" aria-label="${NAMES[lang][i]}">
  <i class="nds-spot"></i><i class="nds-jag"></i><span class="nds-plain" aria-hidden="true">${emblemHtml(i)}<b>${NAMES[lang][i]}</b></span>${cutHtml(NAMES[lang][i], i)}</button>`).join('');

/** The two palettes, as on the DS's lower screen */
export const palettesHtml = (lang, label) => `<div class="nds-palettes" role="group" aria-label="${label}">${PALETTE_NAMES[lang].map((name, i) =>
  `<button type="button" data-palette-id="${i + 1}" aria-pressed="${STYLE.id === String(i + 1)}"><span><i style="background:linear-gradient(90deg,${swatch(i).join(' 50%,')} 50%)"></i>${name}</span></button>`).join('')}</div>`;

const picture = (x, y, w, h, body) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${w} ${h}" preserveAspectRatio="none">${body}</svg>`)}")`;
const blot = (color, seed, arms, body) => picture(-100, -100, 200, 200, `<path fill="${color}" d="${splat(seed, 98, arms, body)}"/>`);
/** Runs across a tile 640 wide that can be repeated. */
const run = (color, seed) => picture(0, 0, 640, 70, `<path fill="${color}" d="M0 -9V0${drips(seed, 0, 0, 640, 0, 23)}V-9Z"/>`);

/** What the style sheets need as variables: the colours, and ink as background pictures */
const varsOf = ({ color: COLOR, looks }) => ({
  ...COLOR,
  ...Object.fromEntries(looks.flatMap(([box, letter], i) => [[`box${i}`, box ?? 'transparent'], [`letter${i}`, letter]])),
  'blot-neon': blot(COLOR.neon, 12, 12, 0.68),
  'blot-mark': blot(COLOR.mark, 12, 12, 0.68),
  'blot-blue': blot(COLOR.blue, 77, 13),
  'blot-rose': blot(COLOR.rose, 58, 11),
  'run-ink': run(COLOR.ink, 5),
  'run-rose': run(COLOR.rose, 31),
  'run-blue': run(COLOR.blue, 17),
  'run-edge': run(COLOR.ink, 17), // the same drops, as a line below them
  dots: picture(0, 0, 400, 300, `<path fill="${COLOR.rose}" d="${halftone(400, 300, 9, (x, y) => 0.8 - 1.7 * Math.hypot(x - 0.5, (y - 0.5) * 0.9))}"/>`),
});
export function dress(el) {
  for (const [name, value] of Object.entries(varsOf(STYLE))) el.style.setProperty(`--${name}`, value);
}
