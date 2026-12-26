import { cellsOf } from './cells.js';
import { OUT, swing } from './motion.js';

/**
 * From the wheel's display to the start screen, as one change up: the shift lights run across, the gear shoots past the
 * camera, the rest of the display follows it in a wave, and thin lines draw the grid. Behind it a wall of blocks comes
 * out of the dark, as when a Smartisan phone is unlocked: every block at a depth of its own, lit from the middle
 * outwards, swinging until all of them are flush.
 *
 * Nothing here runs on time. Every part is a paused animation, `seek` sets all of them to a share of the way, so the
 * change goes as the page is scrolled, stops with it, and runs backwards the same way.
 */
const TOTAL = 1000;
const END = 880; // everything is where it stays. The rest of the way it stands still
/** The share of the way from which on the tiles are nothing but tiles, and can be touched */
export const THERE = END / TOTAL;
/** When each part begins and how long it takes, in thousandths of the way. */
const LIT = { from: 8, each: 7, len: 14 };
const UNLIT = { from: 165, each: 7, len: 45 };
const DIP = [40, 140]; // the display steps back before it is let go
const BACK = 0.95; // to this size
const GEAR = { from: 145, len: 235 };
const CELLS = { from: 185, spread: 190, len: 290 };
const LINES = { from: 290, spread: 120, len: 200, gone: [610, 720] };
const BLOCKS = { from: 325, spread: 130, each: 50, len: 400, more: 80 }; // from the middle to the corners, and by chance; until END at most
const PIT = [330, 470]; // behind the blocks it gets darker still
const LIGHT = 140; // a block has all its light
const DEEP = [0.15, 0.48]; // of the way to the camera: how far below the surface they begin
const DIGITS = { before: 300, len: 230 }; // before the tile is flush; not seen until then
const MORE = [765, END];

const LAMPS = [...Array(5).fill('#2fe05a'), ...Array(5).fill('#ff3b3b'), ...Array(5).fill('#4d7dff')]; // as on the wheel
const HORIZON = [192, 77]; // on the display, in its units: everything comes from there, and it is where the gear stands
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
/** Always the same chance for the same block. @returns {number} 0 to 1 */
const chance = (i, k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };

/**
 * @param {{
 *   root: HTMLElement, the sheet, with the tiles on it
 *   device: any,
 *   place: () => { left: number, top: number, k: number, w: number, h: number },
 *   getWall: () => { tiles: { el: HTMLElement, rect: import('./grid.js').Rect }[], blanks: HTMLElement[], plan: ReturnType<typeof import('./grid.js').layout> },
 * }} opts
 */
export function createUpshift({ root, device, place, getWall }) {
  const { screen } = device;
  /** @type {{ a: Animation, from: number, to: number, at: number }[]} */
  let parts = [];
  /** @type {{ el: HTMLCanvasElement, rect: number[], role: string }[]} */
  let cells = [];
  let painted = -1; // the version of the display the copies are of
  let extras = []; // elements that only exist during the change
  let depth = 0;
  const lines = document.createElement('div');
  const space = document.createElement('div');
  lines.className = 'f1-lines';
  space.className = 'f1-space';
  // Letters are smoothed with grey while they move. Without this they would get coloured edges, and look sharper, at the moment they stop.
  root.style.willChange = 'transform';

  /** Copies every cell of the display into a canvas of its own, exactly where it is, without its background. */
  function copy(at) {
    if (painted === screen.version) return;
    release();
    painted = screen.version;
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const unit = at.k * dpr;
    const whole = document.createElement('canvas');
    const [ox, oy] = [Math.floor(at.left * dpr), Math.floor(at.top * dpr)];
    whole.width = Math.ceil(screen.w * unit) + 2;
    whole.height = Math.ceil(screen.h * unit) + 2;
    const g = whole.getContext('2d');
    g.setTransform(unit, 0, 0, unit, at.left * dpr - ox, at.top * dpr - oy);
    device.paintDash(g);
    cells = cellsOf(device.dash).map(({ rect, role }) => {
      const [x, y, w, h] = rect;
      const [x0, y0] = [Math.floor((at.left + x * at.k) * dpr), Math.floor((at.top + y * at.k) * dpr)];
      const [x1, y1] = [Math.ceil((at.left + (x + w) * at.k) * dpr), Math.ceil((at.top + (y + h) * at.k) * dpr)];
      const el = document.createElement('canvas');
      [el.width, el.height] = [x1 - x0, y1 - y0];
      Object.assign(el.style, { left: `${x0 / dpr}px`, top: `${y0 / dpr}px`, width: `${el.width / dpr}px`, height: `${el.height / dpr}px` });
      el.className = role === 'gear' ? 'f1-cell is-gear' : 'f1-cell';
      el.getContext('2d').drawImage(whole, x0 - ox, y0 - oy, el.width, el.height, 0, 0, el.width, el.height);
      return { el, rect, role };
    });
    whole.width = 0; // gives the memory back at once
    space.append(...cells.map((c) => c.el));
  }

  /** Frees the copies: the visitor is back at the wheel, or the window has another size. */
  function release() {
    clear();
    cells.forEach(({ el }) => { el.remove(); el.width = 0; });
    cells = [];
    painted = -1;
  }

  /** @param {Element} el @param {Keyframe[]} frames with offsets in thousandths @param {number} from @param {number} to */
  function part(el, frames, from, to) {
    const a = el.animate(frames.map((f) => ({ ...f, offset: f.offset / TOTAL })), { duration: TOTAL, fill: 'both' });
    a.pause();
    parts.push({ a, from, to, at: -1 });
  }

  const extra = (parent, name, style = {}) => {
    const el = document.createElement('i');
    el.className = name;
    Object.assign(el.style, style);
    parent?.append(el);
    extras.push(el);
    return el;
  };

  function flyOff(at) {
    const far = Math.hypot(screen.w, screen.h) * 0.62;
    cells.forEach(({ el, rect: [x, y, w, h], role }, i) => {
      const [dx, dy] = [x + w / 2 - HORIZON[0], y + h / 2 - HORIZON[1]];
      const gear = role === 'gear';
      const from = gear ? GEAR.from : CELLS.from + CELLS.spread * Math.min(1, Math.hypot(dx, dy) / far);
      const to = from + (gear ? GEAR.len : CELLS.len);
      const [rx, ry] = gear ? [0, 0] : [(dy < 0 ? -1 : 1) * (14 + ((i * 37) % 24)), (dx < 0 ? 1 : -1) * (12 + ((i * 53) % 30))];
      const pose = (size, turned = 0) => ({ transform: `translate3d(0px, 0px, ${depth * (1 - 1 / size)}px) rotateX(${rx * turned}deg) rotateY(${ry * turned}deg)` });
      // Towards the camera, growing by the same factor on every step: at a steady speed nearly all of it would be at the end.
      const steps = Array.from({ length: 9 }, (_, n) => n / 8);
      part(el, [
        { offset: 0, ...pose(1) },
        { offset: DIP[0], ...pose(1), easing: 'cubic-bezier(0.4, 0, 0.3, 1)' },
        { offset: DIP[1], ...pose(BACK) },
        ...steps.map((t) => ({ offset: from + (to - from) * t, ...pose(BACK * (gear ? 11 : 7) ** (t ** (gear ? 1.15 : 1.5)), t * t) })),
        { offset: TOTAL, ...pose(BACK * (gear ? 11 : 7), 1) },
        { offset: 0, opacity: 1 }, { offset: from + (to - from) * 0.66, opacity: 1 }, { offset: from + (to - from) * 0.97, opacity: 0 }, { offset: TOTAL, opacity: 0 },
      ].sort((a, b) => a.offset - b.offset), DIP[0], to);
    });
    const [left, wide] = [at.left + 29 * at.k, 318 * at.k];
    LAMPS.forEach((color, i) => {
      const el = extra(space, 'f1-lamp', { left: `${left + (wide * i) / 15}px`, top: `${at.top - 3 * at.k}px`, width: `${(wide / 15) * 0.72}px`, height: `${2.4 * at.k}px`, color });
      const [on, off] = [LIT.from + i * LIT.each, UNLIT.from + i * UNLIT.each];
      part(el, [[0, 0], [on, 0], [on + LIT.len, 1], [off, 1], [off + UNLIT.len, 0], [TOTAL, 0]].map(([offset, opacity]) => ({ offset, opacity })), on, off + UNLIT.len);
    });
  }

  /** Lines along all seams, across the whole window */
  function drawGrid({ across, down }) {
    const all = [...down.map((v) => ['X', v]), ...across.map((v) => ['Y', v])];
    all.forEach(([way, v], i) => {
      const el = extra(lines, `f1-line is-${way.toLowerCase()}`, way === 'X' ? { top: `${v}px` } : { left: `${v}px` });
      const from = LINES.from + (LINES.spread * i) / all.length;
      const [none, full] = [`scale${way}(0)`, `scale${way}(1)`];
      part(el, [
        { offset: 0, transform: none, opacity: 1 }, { offset: from, transform: none, easing: OUT }, { offset: from + LINES.len, transform: full },
        { offset: LINES.gone[0], opacity: 1 }, { offset: LINES.gone[1], opacity: 0 }, { offset: TOTAL, transform: full, opacity: 0 },
      ], from, LINES.gone[1]);
    });
  }

  /** @param {HTMLElement} el @param {import('./grid.js').Rect} rect @param {number} i @returns {number} when it is flush */
  function raise(el, rect, i) {
    const [w, h] = [root.clientWidth / 2, root.clientHeight / 2];
    const far = Math.min(1, Math.hypot((rect.left + rect.width / 2 - w) / w, (rect.top + rect.height / 2 - h) / h) / 1.3);
    const from = BLOCKS.from + BLOCKS.spread * far + BLOCKS.each * chance(i, 1);
    const len = Math.min(END - from, BLOCKS.len + BLOCKS.more * chance(i, 2));
    const deep = depth * (DEEP[0] + (DEEP[1] - DEEP[0]) * chance(i, 3));
    const beat = 6.5 + 3.5 * chance(i, 4);
    const dusk = el.querySelector('.f1-dusk'); // below the surface a block is in the shadow of the others
    const shadow = (z) => clamp(-z / (depth * 0.11), 0, 0.85);
    const steps = Array.from({ length: 21 }, (_, n) => {
      const u = n / 20;
      const z = swing(u, deep, beat);
      const light = Math.min(1, (u * len) / LIGHT);
      return { offset: from + len * u, z, light: light * light * (3 - 2 * light) };
    });
    const frame = ({ offset, z, light }) => ({ offset, transform: `translate3d(0px, 0px, ${z.toFixed(2)}px)`, opacity: light * (dusk ? 1 : 1 - shadow(z) * 0.8) });
    part(el, [frame({ ...steps[0], offset: 0 }), ...steps.map(frame), frame({ ...steps[20], offset: TOTAL })], from, from + len);
    if (dusk) {
      const shade = ({ offset, z }) => ({ offset, opacity: shadow(z) });
      part(dusk, [shade({ ...steps[0], offset: 0 }), ...steps.map(shade), { offset: TOTAL, opacity: 0 }], from, from + len);
    }
    return from + len;
  }

  function bringWall({ tiles, blanks, plan }) {
    const pit = extra(null, 'f1-pit');
    root.querySelector('.f1-wall').before(pit);
    part(pit, [{ offset: 0, opacity: 0 }, { offset: PIT[0], opacity: 0 }, { offset: PIT[1], opacity: 1 }, { offset: TOTAL, opacity: 1 }], ...PIT);
    blanks.forEach((el, i) => raise(el, plan.blanks[i], i + 11));
    tiles.forEach(({ el, rect }, i) => {
      const to = raise(el, rect, i);
      const face = el.querySelector(el.classList.contains('is-turned') ? '.f1-face.is-back' : '.f1-face');
      const [a, b] = [to - DIGITS.before, to - DIGITS.before + DIGITS.len];
      for (const d of face.querySelectorAll('.f1-d i')) {
        part(d, [{ offset: 0, transform: 'translateY(400%)' }, { offset: a, transform: 'translateY(400%)', easing: OUT }, { offset: b, transform: 'translateY(0%)' }, { offset: TOTAL, transform: 'translateY(0%)' }], a, b);
      }
    });
    part(root.querySelector('.f1-more'), [{ offset: 0, opacity: 0 }, { offset: MORE[0], opacity: 0 }, { offset: MORE[1], opacity: 1 }, { offset: TOTAL, opacity: 1 }], ...MORE);
  }

  /** Everything in its first or last position, ready to be moved. The tiles must have their places. */
  function prepare() {
    const at = place();
    copy(at);
    clear();
    depth = Math.max(760, Math.round(Math.hypot(root.clientWidth, root.clientHeight) * 0.8));
    root.style.setProperty('--depth', `${depth}px`);
    root.style.setProperty('--horizon', `${at.left + HORIZON[0] * at.k}px ${at.top + HORIZON[1] * at.k}px`);
    root.querySelector('.f1-wall').after(lines);
    root.append(space);
    flyOff(at);
    const wall = getWall();
    drawGrid(wall.plan);
    bringWall(wall);
  }

  /** Nothing is left running, and nothing of the change on the sheet. The copies stay for the way back. */
  function clear() {
    parts.forEach(({ a }) => a.cancel());
    parts = [];
    extras.forEach((el) => el.remove());
    extras = [];
    root.classList.remove('is-moving');
  }

  /** @param {number} h 0: the display, 1: the tiles, as they have been since THERE */
  function seek(h) {
    root.classList.toggle('is-on', h > 0);
    if (h >= 1) return clear();
    root.classList.toggle('is-moving', h > 0);
    if (!parts.length) {
      if (h <= 0) return undefined;
      prepare();
      root.classList.add('is-moving');
    }
    for (const p of parts) {
      const t = clamp(h * TOTAL, p.from, p.to);
      if (t === p.at) continue;
      p.a.currentTime = t;
      p.at = t;
    }
    return undefined;
  }

  return {
    prepare, release, seek,
    /** Whether it could begin at once, and with the picture that is on the display now */
    get ready() { return parts.length > 0; },
    get fresh() { return parts.length > 0 && painted === screen.version; },
    dispose: release,
  };
}
