import covers from './covers.json';

/**
 * The picture on a box: a file in public/covers/ if tools/content/covers.mjs has put one there, otherwise a poster
 * drawn from the title. The same title always gets the same poster.
 */

// The page's own colours, so the posters follow the palette
const [pink, blue, ink, paper, rose, deep] = ['pink', 'blue', 'ink', 'paper', 'rose', 'deep'].map((name) => `var(--${name})`);
const TINTS = [[blue, paper, ink, pink], [ink, pink, paper, blue], [paper, blue, ink, pink], [pink, ink, paper, blue], [deep, ink, pink, paper], [ink, blue, pink, paper], [rose, paper, ink, blue]];

export const escape = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
/** A text that may be given per language. */
export const pick = (v, lang) => (v && typeof v === 'object' ? v[lang] ?? v.zh ?? v.en : v) ?? '';
export const coverOf = (item) => covers[item.id];
/** Where that picture is from: its words in text.js, the page it was found on, and who made it. */
export function creditOf(item) {
  const { steam, box, grid, author } = coverOf(item) ?? {};
  if (steam) return ['steam', `https://store.steampowered.com/app/${steam}/`];
  if (box) return ['scan', `https://github.com/libretro-thumbnails/${box}`];
  return grid ? ['cover', `https://www.steamgriddb.com/grid/${grid}`, author] : null;
}

function seedOf(text) {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b); // similar names must not get similar posters
  return (h ^ (h >>> 15)) >>> 0;
}

const poly = (points, fill) => `<path fill="${fill}" d="M${points.map((p) => p.map((v) => v.toFixed(1)).join(' ')).join('L')}Z"/>`;
const circle = (x, y, r, fill, more = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${more}/>`;

function star(x, y, r, fill, points = 5, inner = 0.42, turn = 0) {
  return poly(Array.from({ length: points * 2 }, (_, i) => {
    const a = (i * Math.PI) / points - Math.PI / 2 + turn;
    const d = i % 2 ? r * inner : r;
    return [x + Math.cos(a) * d, y + Math.sin(a) * d];
  }), fill);
}

function rays(x, y, n, fill, turn) {
  return Array.from({ length: n }, (_, i) => {
    const [a, b] = [(i / n) * 2 * Math.PI + turn, ((i + 0.5) / n) * 2 * Math.PI + turn];
    return poly([[x, y], [x + 260 * Math.cos(a), y + 260 * Math.sin(a)], [x + 260 * Math.cos(b), y + 260 * Math.sin(b)]], fill);
  }).join('');
}

function dots(x0, y0, x1, y1, fill) {
  let d = '';
  for (let j = 0, y = y0; y < y1; j += 1, y += 6) {
    const r = 2.6 * (1 - (y - y0) / (y1 - y0));
    for (let x = x0 + (j % 2) * 3.5; x < x1; x += 7) d += `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
  }
  return `<path fill="${fill}" d="${d}"/>`;
}

/** The posters. h: height, the width is 100. */
const POSTERS = [
  // a sun over ridges
  (h, [a, b, c, d]) => rays(66, h * 0.44, 11, d, 0.1) + circle(66, h * 0.44, 25, b)
    + poly([[0, h * 0.72], [24, h * 0.42], [44, h * 0.66], [62, h * 0.5], [100, h * 0.8], [100, h], [0, h]], c)
    + poly([[24, h * 0.42], [33, h * 0.53], [25, h * 0.58], [18, h * 0.5]], b),
  // a star shooting up
  (h, [a, b, c, d]) => poly([[0, h * 0.95], [0, h * 0.62], [58, h * 0.2], [80, h * 0.42]], c) + poly([[0, h * 0.8], [0, h * 0.7], [56, h * 0.27], [66, h * 0.36]], d)
    + star(70, h * 0.32, 33, c, 5, 0.45, 0.35) + star(70, h * 0.32, 27, b, 5, 0.45, 0.35),
  // rings and dots
  (h, [a, b, c, d]) => dots(0, 0, 104, h * 0.6, d) + [40, 32, 24, 16, 8].map((r, i) => circle(56, h * 0.42, r, i % 2 ? b : c)).join('')
    + poly([[0, h * 0.62], [100, h * 0.5], [100, h * 0.55], [0, h * 0.7]], c),
  // towers at an angle
  (h, [a, b, c, d]) => circle(28, h * 0.27, 17, d)
    + [[8, 0.55, b], [26, 0.38, c], [46, 0.2, b], [64, 0.44, c], [80, 0.3, d]].map(([x, y, f]) => poly([[x, h * y + 7], [x + 15, h * y], [x + 15, h], [x, h]], f)).join('')
    + poly([[50, h * 0.3], [57, h * 0.27], [57, h * 0.33], [50, h * 0.36]], c) + poly([[50, h * 0.42], [57, h * 0.39], [57, h * 0.45], [50, h * 0.48]], c),
  // a bolt across a board
  (h, [a, b, c, d]) => Array.from({ length: 24 }, (_, i) => ((i + (i >> 2)) % 2 ? '' : poly([[(i % 4) * 25, (i >> 2) * 25 + 8], [(i % 4) * 25 + 25, (i >> 2) * 25], [(i % 4) * 25 + 25, (i >> 2) * 25 + 25], [(i % 4) * 25, (i >> 2) * 25 + 33]], d))).join('')
    + [[c, 0], [b, 4]].map(([f, k]) => poly([[66 - k, h * 0.08 + k], [22 + k, h * 0.5 - k * 0.6], [47, h * 0.47], [30 + k, h * 0.84 - k * 2.4], [80 - k * 1.4, h * 0.36 + k], [54, h * 0.38], [72 - k, h * 0.08 + k]], f)).join(''),
];

/** Breaks a title into lines that fit a poster. */
function lines(title) {
  const wide = /[\u2e80-\uffff]/.test(title);
  const most = wide ? 7 : 15;
  const out = [''];
  for (const part of title.match(wide ? /[\x21-\x7e]+|\s+|[^\x21-\x7e\s]/g : /\S+\s*/g) ?? []) {
    if ((out.at(-1) + part).trim().length > most && out.at(-1)) out.push('');
    out[out.length - 1] += part;
  }
  const rows = out.map((l) => l.trim()).filter(Boolean).slice(0, 3);
  return { rows, size: wide ? 13 : Math.min(14, 158 / Math.max(...rows.map((l) => l.length))) };
}

/** @param {{ id: string, title: any }} item @param {number} ratio width / height */
function poster(item, ratio, lang, plain) {
  const seed = seedOf(item.id);
  const h = 100 / ratio;
  const tint = TINTS[seed % TINTS.length];
  const { rows, size } = lines(pick(item.title, lang));
  const step = size * 1.42;
  const y0 = h - 7 - rows.length * step;
  const words = plain ? '' : `<g transform="rotate(-5 50 ${h * 0.8})">${rows.map((row, i) => {
    const y = y0 + i * step;
    const w = [...row].reduce((n, c) => n + (c > '\u2e80' ? 1 : c === ' ' ? 0.2 : 0.53), 0) * size + 10;
    return `${poly([[4, y + 1], [4 + w, y - 1], [2 + w, y + size * 1.3], [6, y + size * 1.36]], ink)}<text x="9" y="${y + size * 1.02}" font-size="${size}" fill="${paper}">${escape(row)}</text>`;
  }).join('')}</g>`;
  return `<svg viewBox="0 0 100 ${h.toFixed(1)}" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path fill="${tint[0]}" d="M0 0H100V${h + 1}H0Z"/>${POSTERS[(seed >>> 8) % POSTERS.length](h, tint)}${words}</svg>`;
}

/**
 * @param {{ ratio: number, lang: 'zh' | 'en', plain?: boolean, small?: boolean, whole?: boolean, cut?: number[] }} opts
 *   plain: without the title, for discs and labels. small: the file for the shelf. whole: a scan that fills its place to
 *   the edges. cut: leave out this much of a scan at its top, right, bottom and left (0 to 1), the console's band
 * @returns {string} HTML that fills its parent
 */
export function coverHtml(item, { ratio, lang, plain = false, small = false, whole = false, cut }) {
  const file = covers[item.id];
  if (!file) return poster(item, ratio, lang, plain);
  const address = (end) => `${import.meta.env.BASE_URL}covers/${encodeURIComponent(item.id)}${end}.webp?v=${file.v}`;
  const style = [];
  if (!small) style.push(`background:url(${address('-s')}) center/${whole ? '100% 100%' : 'cover'}`); // it is there already
  if (whole) style.push('object-fit:fill');
  if (cut?.some(Boolean)) {
    const [top, right, bottom, left] = cut;
    const [w, h] = [1 / (1 - left - right), 1 / (1 - top - bottom)];
    style.push(`position:absolute;max-width:none;width:${(w * 100).toFixed(1)}%;height:${(h * 100).toFixed(1)}%;left:${(-left * w * 100).toFixed(1)}%;top:${(-top * h * 100).toFixed(1)}%`);
  }
  return `<img src="${address(small ? '-s' : '')}" alt="" decoding="async" draggable="false"${style.length ? ` style="${style.join(';')}"` : ''}>`;
}
