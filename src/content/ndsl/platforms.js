import { escape, pick } from './cover.js';
import { FORMATS } from './formats.js';

/**
 * Which console a game is for. Its box says so, from whatever region (-jp) or year (-old) that is; a digital edition may
 * name one as "platform" in library.json, and is otherwise kept with the others that have none.
 */
export const platformOf = ({ format, platform }) => (FORMATS[platform] ? platform : format).replace(/-(jp|old)$/, '');

/** Its name, for narrow labels in short */
export const nameOf = ({ format, platform }, lang, short = false) => {
  const { name, short: brief } = FORMATS[platform] ?? FORMATS[format];
  return pick((short && brief) || name, lang);
};

const NEXT = ['ps1', 'xbox']; // where a new line begins: Nintendo; Sony and Sega; computers and the rest

/** Buttons to see only one console's games, in the order of formats.js; nothing if there is no choice. */
export function platformsHtml(items, lang, text, label = text.platforms) {
  const count = {};
  for (const item of items) count[platformOf(item)] = (count[platformOf(item)] ?? 0) + 1;
  const lines = [[['', text.all, items.length]]];
  for (const id of Object.keys(FORMATS)) {
    if (NEXT.includes(id)) lines.push([]);
    if (count[id]) lines.at(-1).push([id, pick(FORMATS[id].name, lang), count[id]]);
  }
  if (Object.keys(count).length < 2) return '';
  return `<div class="nds-platforms" role="group" aria-label="${label}">${lines.filter((line) => line.length).map((line, l) => `<div>${line.map(([id, name, n], i) => (
    `<button type="button" style="--n:${i + l * 3}" data-platform="${id}" aria-pressed="${!id}"><span>${escape(name)}<b>${n}</b></span></button>`)).join('')}</div>`).join('')}</div>`;
}
