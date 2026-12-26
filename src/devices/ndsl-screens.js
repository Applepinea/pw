import { COLOR, EMBLEM, FAT, NAMES, SERIF, cut, unitOf } from './ndsl-style.js';

/** What the DS shows: above the title card of the chosen category, below the menu with all four. */
const { pink, blue, deep, ink, paper } = COLOR;
export const TOP = { w: 320, h: 232, bg: pink }; // 61.9 x 44.9 mm (~1.38:1)
export const BOTTOM = { w: 320, h: 244, bg: blue }; // 60.3 x 46.0 mm (~1.31:1)

/** Part of the movement from a on, shooting a little past its end. */
const snap = (t, a) => {
  const u = Math.min(1, Math.max(0, (t - a) / 0.5)) - 1;
  return 1 + 2.4 * u ** 3 + 1.4 * u ** 2;
};

/** Draws with the origin at (x, y), turned by degrees and enlarged. */
function at(g, x, y, turn, size, fn) {
  if (size <= 0) return;
  g.save();
  g.translate(x, y);
  g.rotate(turn * 0.01745);
  g.scale(size, size);
  fn();
  g.restore();
}

function shape(g, color, points) {
  g.fillStyle = color;
  g.beginPath();
  points.forEach(([x, y]) => g.lineTo(x, y));
  g.fill();
}

/** A torn piece of paper around (x, y): half its width and height, and how crooked it is. */
const slab = (g, color, x, y, w, h, k) => shape(g, color, [[x - w, y - h + k], [x + w, y - h - k], [x + w - k, y + h - k], [x - w + k, y + h + k]]);

const isHan = (text) => text > '\u2e80';
function setFont(g, text, size, serif) {
  g.font = `${serif || isHan(text) ? 900 : 400} ${size}px ${serif ? SERIF : FAT}`;
  return g.measureText(text).width;
}

/** One line of text on the height of y, as heavy as it gets. x: its middle */
function say(g, text, size, color, x = 0, y = 0, serif = false) {
  setFont(g, text, size, serif);
  g.textAlign = 'center';
  g.fillStyle = g.strokeStyle = color;
  g.miterLimit = 2;
  g.lineWidth = size * size * 0.0004; // small characters would fill up
  g.fillText(text, x, y + size * 0.38);
  if (isHan(text)) g.strokeText(text, x, y + size * 0.38);
}

/** Cut-out letters filling a width of w. t: 0 to 1, the letters slam down one after the other. */
function word(g, text, from, w, size, t) {
  const letters = cut(text, from);
  const tall = isHan(text) ? 1 : 1.5;
  const widths = letters.map((l) => setFont(g, l.ch, 100, l.serif) * l.size + 14 / tall);
  const all = widths.reduce((a, b) => a + b);
  const k = Math.min(size, w / all);
  let x = (-k * all) / 2;
  letters.forEach((l, i) => {
    const half = widths[i] / 2;
    const land = snap(t, i * 0.12);
    at(g, x + half * k, l.down * 100 * k, l.turn, k * (2.2 - 1.2 * land) * (land > 0.02), () => {
      g.scale(1, tall);
      if (l.box) slab(g, l.box, 0, 0, half, 57 * l.size, 3);
      say(g, l.ch, 100 * l.size, l.ink, 0, 0, l.serif);
    });
    x += half * 2 * k;
  });
}

/** A star with many uneven points */
const burst = (g, r, color) => shape(g, color, Array.from({ length: 26 }, (_, i) => {
  const d = r * (i % 2 ? 0.7 : 0.9 + 0.1 * Math.cos(i * 2.4));
  return [Math.cos(i * 0.2417) * d, Math.sin(i * 0.2417) * d];
}));

function emblem(g, index, size, color) {
  g.fillStyle = color;
  g.scale(size / 100, size / 100);
  g.translate(-50, -50);
  g.fill(new Path2D(EMBLEM[index]), 'evenodd');
}

/**
 * @param {{ selected: number, lang: 'zh' | 'en', t: number }} state t: 1 = at rest
 * @param {number[] | null} counts Items per category, once known
 */
export function drawTop(g, { selected, lang, t }, counts) {
  at(g, 240, 98, 24 * (1 - snap(t, 0.1)), 0.4 + 0.6 * snap(t, 0), () => {
    at(g, 5, 6, 0, 1, () => burst(g, 78, ink));
    burst(g, 77, paper);
    at(g, 5, -1, -8, 1, () => emblem(g, selected, 78, ink));
  });
  // The slab behind the title: blue, white and black, each torn at another angle
  at(g, 107 - 40 * (1 - snap(t, 0)), 121, -7, 1, () => {
    slab(g, blue, -4, -2, 90, 74, 2);
    slab(g, paper, 0, 2, 100, 63, 4);
    slab(g, ink, 0, 2, 94, 57, 4);
  });
  at(g, 107, 121, -6, 1, () => word(g, NAMES[lang][selected], selected, 182, 0.88, t));
  at(g, 66, 38, -7, 1, () => {
    slab(g, ink, 0, 0, 51, 14, 1);
    say(g, lang === 'zh' ? '我的收藏' : 'MY LIBRARY', 18, paper);
  });
  if (!counts) return;
  at(g, 158 + 60 * (1 - snap(t, 0.3)), 199, -5, 1, () => {
    slab(g, paper, 0, 0, 65, 25, 1);
    slab(g, ink, 0, 0, 59, 19, 1);
    const [n, unit] = [`${counts[selected]}`, unitOf(lang, selected, counts[selected])];
    const [a, b] = [setFont(g, n, 40), setFont(g, unit, 22)];
    say(g, n, 40, blue, -b / 2 - 4);
    say(g, unit, 22, paper, a / 2 + 4, 5);
  });
}

export function drawBottom(g, { selected, lang, t }) {
  shape(g, deep, [[0, 150], [320, 78], [320, 128], [0, 206]]);
  // The chosen one last: it lies over its neighbours.
  for (const i of [0, 1, 2, 3, selected]) {
    const on = i === selected;
    at(g, i % 2 ? 239 : 80, i > 1 ? 180 : 62, i % 3 ? 6 : -6, on ? 0.7 + 0.3 * snap(t, 0) : 1, () => {
      if (on) {
        slab(g, ink, 3, 6, 78, 46, 4);
        slab(g, paper, -2, -3, 78, 46, 3);
        slab(g, pink, -2, -3, 70, 38, 3);
        word(g, NAMES[lang][i], i, 124, 0.62, 1);
      } else {
        slab(g, ink, 0, 0, 63, 27, 2);
        say(g, NAMES[lang][i], 30, paper, 18);
        at(g, -40, -1, 0, 1, () => emblem(g, i, 30, blue));
      }
    });
  }
}
