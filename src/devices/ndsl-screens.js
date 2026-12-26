import { EMBLEM, FACES, NAMES, PALETTE_NAMES, STYLE, cut, swatch, unitOf } from './ndsl-style.js';
import { drips, halftone, splat } from './ndsl-ink.js';

/** What the DS shows: above the title card of the chosen category, below the menu with all four and the choice of two palettes. */
export const TOP = { w: 320, h: 232, bg: () => STYLE.color.pink }; // 61.9 x 44.9 mm (~1.38:1)
export const BOTTOM = { w: 320, h: 244, bg: () => STYLE.color.blue }; // 60.3 x 46.0 mm (~1.31:1)

/** How long a new title takes to come in, and from when on the ink hides the old one (0 to 1) */
export const TITLE_MS = 950;
export const HIDDEN = 0.2;

const part = (t, a, d) => Math.min(1, Math.max(0, (t - a) / d));
const ease = (u) => u * u * (3 - 2 * u);
/** From 0 to 1 during d from a on, shooting a little past its end. */
const snap = (t, a, d) => {
  const u = part(t, a, d) - 1;
  return 1 + 2.4 * u ** 3 + 1.4 * u ** 2;
};
/** Trembles after something has landed at a. */
const jelly = (t, a, d) => {
  const u = part(t, a, d);
  return Math.sin(u * 15) * (1 - u) ** 2;
};

/** Draws with the origin at (x, y), turned by degrees and enlarged. */
function at(g, x, y, turn, sx, sy, fn) {
  if (sx <= 0.01 || sy <= 0.01) return;
  g.save();
  g.translate(x, y);
  g.rotate(turn * 0.01745);
  g.scale(sx, sy);
  fn(g);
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
function setFont(g, text, size, face = 0) {
  g.font = `900 ${size}px ${FACES[face]}`;
  return g.measureText(text);
}

/** One line of text, its middle at (x, y) */
function say(g, text, size, color, x = 0, y = 0, face = 0) {
  const { actualBoundingBoxAscent: up, actualBoundingBoxDescent: down } = setFont(g, text, size, face);
  g.textAlign = 'center';
  g.fillStyle = color;
  g.fillText(text, x, y + (up - down) / 2);
}

/** Cut-out letters filling a width of w, each on its own: how to draw it, and where its middle is. */
function word(g, text, from, w, size) {
  const letters = cut(text, from);
  const tall = isHan(text) ? 1 : 1.4;
  const widths = letters.map((l) => setFont(g, l.ch, 100, l.face).width * l.size + 14 / tall);
  const all = widths.reduce((a, b) => a + b);
  const k = Math.min(size, w / all);
  let x = (-k * all) / 2;
  return letters.map((l, i) => {
    const half = widths[i] / 2;
    x += half * k * 2;
    return {
      x: x - half * k, y: l.down * 100 * k, turn: l.turn, w: half * k + 4, h: 60 * l.size * k * tall + 4,
      draw(c) {
        c.scale(k, k * tall);
        if (l.box) slab(c, l.box, 0, 0, half, 57 * l.size, 3);
        say(c, l.ch, 100 * l.size, l.ink, 0, 0, l.face);
      },
    };
  });
}

/** @type {Map<string, Path2D>} */
const paths = new Map();
/** Fills a shape from ndsl-ink.js that is made when first needed. */
function pour(g, color, name, make) {
  if (!paths.has(name)) paths.set(name, new Path2D(make()));
  g.fillStyle = color;
  g.fill(paths.get(name), 'nonzero');
}

/** @type {Map<string, HTMLCanvasElement>} */
const pictures = new Map();
/**
 * What never changes behind the rest. The DS's screens are drawn again in every frame of a change, so there it is a
 * picture; the page's large canvas, drawn once, gets it as sharp as it can be.
 */
function backdrop(g, name, { w, h }, draw) {
  const scale = g.getTransform().a;
  if (scale > 4) {
    draw(g);
    return;
  }
  if (!pictures.has(name)) {
    const canvas = document.createElement('canvas');
    canvas.width = w * 4;
    canvas.height = h * 4;
    const c = canvas.getContext('2d');
    c.scale(4, 4);
    draw(c);
    pictures.set(name, canvas);
  }
  g.drawImage(pictures.get(name), 0, 0, w, h);
}

function emblem(g, index, size, color) {
  g.fillStyle = color;
  g.scale(size / 100, size / 100);
  g.translate(-50, -50);
  g.fill(new Path2D(EMBLEM[index]), 'evenodd');
}

/**
 * The parts of a title card, from the back to the front. Each says where its middle is, how far it reaches from there
 * (w, h, before its turn), how to draw it around that point, and how it comes in: at t (0 to 1) it is still moved by
 * dx and dy, turned by so many degrees more, and stretched by sx and sy. The page moves the same parts as layers of
 * their own (content/ndsl/title.js), so both look alike.
 * @typedef {{ x: number, y: number, turn: number, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void,
 *   pose: (t: number) => number[] }} Part  pose: [dx, dy, turn, sx, sy]
 */
/** @type {Map<string, Part[]>} */
let made = new Map();
/** Measured with other fonts or drawn in other colours than those that are there now */
export const forget = () => {
  made = new Map();
  pictures.clear();
};

/** @param {{ index: number, lang: 'zh' | 'en', count?: number }} what @returns {Part[]} */
export function titleParts(g, { index, lang, count }) {
  const key = [index, lang, count].join();
  if (made.has(key)) return made.get(key);
  const { blue, ink, paper, neon, label } = STYLE.color;
  /** @type {Part[]} */
  const list = [];
  // Nothing may touch the screen's edges, whose pixels are repeated around it (devices/screen.js).
  // Thrown at the screen, it covers everything, then draws back to its place behind the title.
  list.push({
    x: 112, y: 118, turn: 0, w: 118, h: 118,
    draw: (c) => pour(c, blue, 'title', () => splat(77, 106, 13, 0.78)),
    pose(t) {
      const out = part(t, 0, HIDDEN * 0.9);
      const s = 3.6 * (1 - (1 - out) ** 2) - 2.6 * ease(part(t, HIDDEN, 0.27)) + 0.1 * jelly(t, 0.46, 0.4);
      return [0, 0, -60 * (1 - ease(part(t, 0, 0.5))), s, s];
    },
  });
  list.push({
    x: 241, y: 98, turn: 0, w: 82, h: 82,
    draw(c) {
      at(c, 4, 5, 0, 1, 1, () => pour(c, ink, 'badge', () => splat(41, 71, 13)));
      pour(c, paper, 'badge');
      at(c, 0, 0, -8, 1, 1, () => emblem(c, index, 66, ink));
    },
    pose(t) {
      const s = snap(t, 0.24, 0.24) + 0.12 * jelly(t, 0.46, 0.36);
      return [0, 0, -140 * (1 - snap(t, 0.24, 0.34)), s, s];
    },
  });
  list.push({
    x: 107, y: 121, turn: -7, w: 108, h: 76,
    draw(c) {
      slab(c, ink, 4, 8, 98, 62, 4);
      slab(c, paper, 0, 2, 100, 63, 4);
      slab(c, ink, 0, 2, 94, 57, 4);
    },
    pose: (t) => [-60 * (1 - snap(t, 0.24, 0.2)), 0, 16 * (1 - snap(t, 0.24, 0.26)), snap(t, 0.22, 0.2), 0.25 + 0.75 * snap(t, 0.27, 0.22)],
  });
  const [cos, sin] = [Math.cos(-6 * 0.01745), Math.sin(-6 * 0.01745)];
  word(g, NAMES[lang][index], index, 180, 0.86).forEach((l, i) => {
    const down = 0.36 + i * (lang === 'zh' ? 0.11 : 0.06);
    list.push({
      ...l,
      x: 107 + l.x * cos - l.y * sin,
      y: 121 + l.x * sin + l.y * cos,
      turn: l.turn - 6,
      pose(t) {
        const u = part(t, down, 0.12);
        const [s, j] = [u > 0 ? 2.7 - 1.7 * u * u : 0, 0.22 * jelly(t, down + 0.12, 0.3)];
        return [0, -18 * (1 - u * u), (i % 2 ? 24 : -24) * (1 - u), s * (1 + j), s * (1 - j)];
      },
    });
  });
  list.push({
    x: 68, y: 37, turn: -7, w: 60, h: 20,
    draw(c) {
      shape(c, label, [[-54, -13], [-49, -7], [-54, 0], [-49, 7], [-53, 15], [54, 13], [49, 6], [54, -1], [49, -8], [53, -15]]); // torn tape
      say(c, lang === 'zh' ? '我的收藏' : 'MY LIBRARY', 21, ink, 0, 0);
    },
    pose: (t) => [-26 * (1 - snap(t, 0.52, 0.2)), 0, 14 * (1 - snap(t, 0.52, 0.26)), snap(t, 0.52, 0.2), 1],
  });
  if (count !== undefined) {
    const [n, unit] = [`${count}`, unitOf(lang, index, count)];
    const [a, b] = [setFont(g, n, 42).width, setFont(g, unit, 23).width];
    const k = Math.min(1, 100 / (a + b));
    list.push({
      x: 160, y: 199, turn: -5, w: 72, h: 30,
      draw(c) {
        slab(c, paper, 0, 0, 65, 25, 1);
        slab(c, ink, 0, 0, 59, 19, 1);
        c.scale(k, k);
        say(c, n, 42, neon, -b / 2 - 4);
        say(c, unit, 23, paper, a / 2 + 4, 3);
      },
      pose: (t) => [80 * (1 - snap(t, 0.6, 0.22)), 0, 30 * (1 - snap(t, 0.6, 0.3)), snap(t, 0.6, 0.16), 1 + 0.2 * jelly(t, 0.76, 0.24)],
    });
  }
  made.set(key, list);
  return list;
}

const drawPart = (g, p, [dx, dy, turn, sx, sy]) => at(g, p.x + dx, p.y + dy, p.turn + turn, sx, sy, p.draw);

/** Dots that fade before they reach the edges: around the screen its outermost pixels repeat (devices/screen.js). */
const field = () => halftone(300, 212, 11, (x, y) => 1.25 - 2.6 * Math.hypot(x - 0.62, (y - 0.62) * 0.9));

/**
 * @param {{ selected: number, before: number, lang: 'zh' | 'en', t: number, bare: boolean }} state t: 1 = at rest;
 *   before: what was chosen until now. bare: the page plays the title, so there is only the background
 * @param {number[] | null} counts Items per category, once known
 */
export function drawTop(g, { selected, before, lang, t, bare }, counts) {
  backdrop(g, 'top', TOP, (c) => at(c, 10, 10, 0, 1, 1, () => pour(c, STYLE.color.rose, 'field', field)));
  if (bare) return;
  const parts = (index) => titleParts(g, { index, lang, count: counts?.[index] });
  if (t < HIDDEN) for (const p of parts(before)) drawPart(g, p, p.pose(1));
  for (const p of parts(selected)) drawPart(g, p, p.pose(t));
}

const PLACES = [[80, 60, -6], [239, 57, 5], [80, 139, 5], [239, 137, -6]];
const ROWS = [98, 184]; // below these the second row begins, and the palettes

/** What lies under a finger on the lower screen, u and v from its top left corner, 0 to 1 */
export function under(u, v) {
  const [right, y] = [u > 0.5 ? 1 : 0, v * BOTTOM.h];
  return y > ROWS[1] ? { palette: right } : { index: right + (y > ROWS[0] ? 2 : 0) };
}

/** Two small slabs along the lower edge, each with its own colours. */
function drawPalettes(g, lang, { ink, paper }) {
  for (const i of [0, 1]) {
    const on = STYLE.id === String(i + 1);
    at(g, i ? 236 : 84, 211, i ? -2 : 2, 1, 1, () => {
      if (on) slab(g, ink, 0, 0, 72, 23, 2);
      slab(g, on ? paper : ink, 0, 0, on ? 68 : 66, on ? 19 : 18, 2);
      const [a, b] = swatch(i);
      g.lineWidth = 2;
      g.strokeStyle = on ? ink : paper;
      for (const [color, from] of [[a, 0.5], [b, 1.5]]) {
        g.fillStyle = color;
        g.beginPath();
        g.arc(-46, 0, 10, from * Math.PI, (from + 1) * Math.PI);
        g.fill();
      }
      g.beginPath();
      g.arc(-46, 0, 10, 0, Math.PI * 2);
      g.stroke();
      say(g, PALETTE_NAMES[lang][i], lang === 'zh' ? 25 : 22, on ? ink : paper, 14);
    });
  }
}

export function drawBottom(g, { selected, lang, t }) {
  const { pink, blue, deep, ink, paper, mark } = STYLE.color;
  backdrop(g, 'bottom', BOTTOM, (c) => {
    at(c, 0, 128, 0, 1, 1, () => pour(c, deep, 'floor', () => halftone(320, 124, 12, (x, y) => y * 0.95)));
    pour(c, pink, 'ceiling', () => `M0 0V15${drips(23, 0, 15, 320, 9, 13)}V0Z`);
  });
  // The chosen one last: it lies over its neighbours.
  drawPalettes(g, lang, STYLE.color);
  for (const i of [0, 1, 2, 3, selected]) {
    const on = i === selected;
    const [x, y, turn] = PLACES[i];
    if (on) {
      const s = 0.3 + 0.7 * snap(t, 0, 0.26) + 0.1 * jelly(t, 0.24, 0.4);
      at(g, x, y, i * 70, s * 1.12, s, () => pour(g, ink, 'spot', () => splat(12, 86, 12)));
      at(g, x - 3, y - 4, i * 70, s * 1.12, s, () => pour(g, mark, 'spot'));
    }
    const j = on ? 0.14 * jelly(t, 0.1, 0.5) : 0;
    const s = on ? 0.7 + 0.3 * snap(t, 0, 0.3) : 1;
    at(g, x, y, turn, s * (1 + j), s * (1 - j), () => {
      if (on) {
        slab(g, ink, 3, 5, 72, 40, 4);
        slab(g, paper, -2, -3, 72, 40, 3);
        slab(g, ink, -2, -3, 66, 34, 3);
        for (const l of word(g, NAMES[lang][i], i, 118, 0.56)) at(g, l.x - 2, l.y - 3, l.turn, 1, 1, l.draw);
      } else {
        slab(g, ink, 0, 0, 65, 27, 2);
        say(g, NAMES[lang][i], lang === 'zh' ? 34 : 28, paper, lang === 'zh' ? 18 : 20);
        at(g, -40, -1, 0, 1, 1, () => emblem(g, i, 30, blue));
      }
    });
  }
}
