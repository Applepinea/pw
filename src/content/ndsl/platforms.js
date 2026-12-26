import { escape, pick } from './cover.js';
import { FORMATS } from './formats.js';

/**
 * Which console a game is for. Its box says so, from whatever region (-jp) or year (-old) that is; a digital edition may
 * name one as "platform" in library.json, and is otherwise kept with the others that have none.
 */
export const platformOf = ({ format, platform }) => (FORMATS[platform] ? platform : format).replace(/-(jp|old)$/, '');

/** Buttons to see only one console's games, in the order of formats.js; nothing if there is no choice. */
export function platformsHtml(items, lang, text) {
  const count = {};
  for (const item of items) count[platformOf(item)] = (count[platformOf(item)] ?? 0) + 1;
  const there = Object.keys(FORMATS).filter((id) => count[id]);
  if (there.length < 2) return '';
  const button = (id, name, n, i) => `<button type="button" style="--n:${i}" data-platform="${id}" aria-pressed="${!id}"><span>${escape(name)}<b>${n}</b></span></button>`;
  return `<div class="nds-platforms" role="group" aria-label="${text.platforms}">${button('', text.all, items.length, 0)}${
    there.map((id, i) => button(id, pick(FORMATS[id].name, lang), count[id], i + 1)).join('')}</div>`;
}
