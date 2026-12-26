import { FORMATS } from './formats.js';
import { coverHtml, coverOf, escape, pick } from './cover.js';
import { MEDIA } from './media.js';

/**
 * Builds an item as a thing: its case, box or sleeve, and what is inside. Sizes are millimetres times --mm, which
 * whoever shows it sets, so the same object stands on the shelf and lies large in the hand. Looks: object.css.
 */

const box = (list) => ['left', 'top', 'width', 'height'].map((k, i) => `${k}:calc(var(--mm)*${list[i]})`).join(';');
const inset = (list) => `inset:${list.map((v) => `calc(var(--mm)*${v})`).join(' ')}`;

/** What is not picture on a scan of the real box, the console's band above all: how much, at the top, right, bottom and left. */
function bandOf(item, { size: [w, h], art, strip, kind, scan }) {
  if (!coverOf(item)?.box || scan) return undefined;
  const [across, up] = kind === 'box' ? [w, h] : [w - art[1] - art[3], h - art[0] - art[2]];
  return ['top', 'right', 'bottom', 'left'].map((side, i) => ((side === strip?.[0] ? strip[1] : 0) + (kind === 'box' ? art[i] : 0)) / (i % 2 ? across : up));
}

/** The printed front: picture, platform band, shine. A scan is all of it at once. */
function front(item, format, lang, small) {
  const { size: [w, h], art, strip, mark, badge, align, kind, scan } = format;
  const shine = kind === 'case' || kind === 'tape' ? '<i class="nds-shine"></i>' : '';
  if (coverOf(item)?.box && scan !== 'bare') return `<div class="nds-art" style="${inset(kind === 'box' ? [0, 0, 0, 0] : art)}">${coverHtml(item, { ratio: 1, lang, small, whole: true })}</div>${shine}`;
  const [side, breadth, bg, color, text, letters] = strip ?? [];
  const room = [...art];
  if (side === 'top') room[0] += breadth;
  if (side === 'bottom') room[2] += breadth;
  if (side === 'left') room[3] += breadth;
  if (side === 'right') room[1] += breadth;
  const ratio = (w - room[1] - room[3]) / (h - room[0] - room[2]);
  let band = '';
  if (strip) {
    const across = side === 'left' || side === 'right';
    const place = side === 'tag' ? [art[3], art[0], breadth, breadth]
      : side === 'top' ? [art[3], art[0], w - art[1] - art[3], breadth]
        : side === 'bottom' ? [art[3], h - art[2] - breadth, w - art[1] - art[3], breadth]
          : [side === 'left' ? art[3] : w - art[1] - breadth, art[0], breadth, h - art[0] - art[2]];
    band = `<b class="nds-strip is-${side}${align ? ` at-${align}` : ''}" style="${box(place)};background:${bg};color:${color}${letters ? `;font-size:calc(var(--mm)*${letters})` : ''}"><span${across ? ' class="is-tall"' : ''}>${text}</span>${mark ? `<i class="nds-mark">${mark}</i>` : ''}</b>`;
  }
  if (badge) band += `<b class="nds-badge" style="${box(badge)};background:${badge[4]}">${badge[5]}</b>`;
  return `<div class="nds-art" style="${inset(room)}">${coverHtml(item, { ratio, lang, small })}</div>${band}${shine}`;
}

function media(item, format, lang) {
  const m = MEDIA[format.media];
  const [w, h] = m.size;
  const size = `--mw:${w};--mh:${h};--lift:${m.lift ?? 1}${m.middle ? ';--at:50%' : ''}`;
  const print = (ratio) => coverHtml(item, { ratio, lang, plain: true, cut: bandOf(item, format) });
  if (format.media === 'record') {
    const grooves = [146, 134, 121, 108, 95, 82, 69].map((r) => `<circle cx="150" cy="150" r="${r}"/>`).join('');
    return `<div class="nds-media is-record" style="${size}"><svg viewBox="0 0 300 300" aria-hidden="true"><circle cx="150" cy="150" r="150" fill="#141216"/><g fill="none" stroke="#38343d" stroke-width="1.6">${grooves}</g><path fill="#fff" opacity=".13" d="M150 150L40 48A150 150 0 0 1 84 15ZM150 150L260 252A150 150 0 0 1 216 285Z"/></svg><div class="nds-label" style="left:33%;top:33%;width:34%;height:34%;border-radius:50%">${print(1)}</div><i class="nds-hole"></i></div>`;
  }
  if (m.round) {
    return `<div class="nds-media is-disc" style="${size}"><div class="nds-label" style="inset:0;border-radius:50%">${print(1)}</div><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="59" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="1.6"/><path fill="#fff" opacity=".26" d="M60 60L18 14A62 62 0 0 1 36 3ZM60 60L102 106A62 62 0 0 1 84 117Z"/><circle cx="60" cy="60" r="19" fill="#dfe3e7"/><circle cx="60" cy="60" r="12.5" fill="none" stroke="#9aa1a8" stroke-width="1.2"/></svg><i class="nds-hole"></i></div>`;
  }
  const [x, y, lw, lh, r] = m.label;
  const grip = m.grip ? `<rect x="${m.grip[0]}" y="${m.grip[1]}" width="${m.grip[2]}" height="${m.grip[3]}" rx="${m.grip[3] / 2}" fill="#000" opacity=".2"/>` : '';
  const drawn = (inner) => `<svg viewBox="0 0 ${w} ${h}" aria-hidden="true">${inner}</svg>`;
  const whole = `${drawn(`<path fill="${m.color}" d="${m.shape}"/>${grip}`)}<div class="nds-label" style="${box([x, y, lw, lh])};border-radius:calc(var(--mm)*${r})">${print(lw / lh)}</div>${m.over ? drawn(m.over) : ''}`;
  return `<div class="nds-media" style="${size}">${m.turned ? `<div class="nds-turned">${whole}</div>` : whole}</div>`;
}

/**
 * @param {{ lang: 'zh' | 'en', whole?: boolean }} opts whole: with its inside, for opening it. On the shelf only what shows.
 * @returns {string}
 */
export function objectHtml(item, { lang, whole = false }) {
  const format = FORMATS[item.format];
  const { size: [w, h, d], kind, shell, inside = shell, spine } = format;
  const title = escape(pick(item.title, lang));
  const face = (cls, html = '', style = '') => `<div class="nds-face ${cls}"${style && ` style="${style}"`}>${html}</div>`;
  const cover = face('is-front', front(item, format, lang, !whole));
  const back = spine ? face('is-spine', `<span>${title}</span>`, `background:${spine[0]};color:${spine[1]}`) : '';
  let parts = back + cover;
  if (whole && kind === 'case') {
    const cut = bandOf(item, format);
    const lining = format.manual ? `<div class="nds-manual">${coverHtml(item, { ratio: (w * 0.76) / (h * 0.82), lang, cut })}</div>`
      : `<div class="nds-print">${coverHtml(item, { ratio: w / h, lang, plain: true, cut })}</div><i class="nds-tint" style="opacity:${format.print}"></i>`;
    const { size: [mw, mh], round, middle } = MEDIA[format.media];
    parts = face('is-tray', `<i class="nds-well${round ? ' is-round' : ''}${middle ? ' is-middle' : ''}" style="--mw:${mw};--mh:${mh}"></i>${media(item, format, lang)}`)
      + `<div class="nds-hinge">${back}${face('is-spine-in')}<div class="nds-lid">${cover}${face('is-inner', lining)}</div></div>`;
  } else if (whole && kind !== 'flat') {
    parts = face('is-back') + media(item, format, lang) + (kind === 'box' ? face('is-flap') : '') + parts;
  }
  return `<div class="nds-turn is-${kind}" style="--w:${w};--h:${h};--d:${d};--rise:${rise(format)};--shell:${shell};--inside:${inside}">${parts}</div>`;
}

/** How far a cartridge or cassette comes out at the top. */
const rise = ({ kind, media: name }) => ({ box: 1.08, tape: 0.78 }[kind] ?? 0) * (name ? MEDIA[name].size[1] : 0);

/** Width and height an opened item needs, in millimetres. */
export function openSize({ format }) {
  const { size: [w, h, d], kind, media: name } = FORMATS[format];
  const up = h + rise(FORMATS[format]);
  return { case: [2 * w + d, h], box: [Math.max(w * 1.2, (MEDIA[name]?.size[0] ?? 0) * 1.12), up], tape: [w * 1.5, up], sleeve: [w * 1.56, h], flat: [w * 1.1, h] }[kind];
}
