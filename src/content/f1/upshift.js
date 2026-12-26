import { cellsOf } from './cells.js';
import { OUT } from './motion.js';

/**
 * From the wheel's display to the start screen, as one change up: the shift lights run across, the gear shoots past the
 * camera, the rest of the display follows it in a wave, thin lines draw the grid, and the tiles float up into it from
 * below, each at a speed of its own, as on a Smartisan phone when it is unlocked. Then a light passes over them, and the words and numbers arrive.
 *
 * Nothing here runs on time. Every part is a paused animation, `seek` sets all of them to a share of the way, so the
 * change goes as the page is scrolled, stops with it, and runs backwards the same way.
 */
const TOTAL = 1000;
/** When each part begins and how long it takes, in thousandths of the way. The words are counted back from the tile's arrival. */
const LIT = { from: 8, each: 7, len: 14 };
const UNLIT = { from: 165, each: 7, len: 45 };
const DIP = [40, 140]; // the display steps back before it is let go
const BACK = 0.95; // to this size
const GEAR = { from: 145, len: 235 };
const CELLS = { from: 185, spread: 190, len: 290 };
const LINES = { from: 360, spread: 130, len: 210, gone: [820, 960] };
const TILES = { from: 400, len: 330, slower: 150 }; // the last one takes so much longer
const APART = [0.62, 0.24]; // how far the rows and the columns are pulled apart below the window, in window heights
const FLOAT = 'cubic-bezier(0.22, 0.7, 0.16, 1)';
const WORDS = { before: 320, each: 14, len: 165 };
const LIGHT = { from: 745, len: 190 };
const MORE = [870, 985];

const LAMPS = [...Array(5).fill('#2fe05a'), ...Array(5).fill('#ff3b3b'), ...Array(5).fill('#4d7dff')]; // as on the wheel
const HORIZON = [192, 77]; // on the display, in its units: everything comes from there, and it is where the gear stands
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/**
 * @param {{
 *   root: HTMLElement, the sheet, with the tiles on it
 *   device: any,
 *   place: () => { left: number, top: number, k: number, w: number, h: number },
 *   getTiles: () => { el: HTMLElement, rect: { left: number, top: number, width: number, height: number } }[],
 * }} opts
 */
export function createUpshift({ root, device, place, getTiles }) {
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

  const extra = (parent, name, style) => {
    const el = document.createElement('i');
    el.className = name;
    Object.assign(el.style, style);
    parent.append(el);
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

  /** Lines along the edges of the tiles, across the whole window */
  function drawGrid(tiles) {
    const edges = (a, size) => [...new Set(tiles.flatMap(({ rect }) => [rect[a], rect[a] + rect[size]]))].sort((p, q) => p - q);
    const all = [...edges('top', 'height').map((v) => ['X', v]), ...edges('left', 'width').map((v) => ['Y', v])];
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

  function bringTiles(tiles) {
    const [width, height] = [root.clientWidth, root.clientHeight];
    const range = (key) => { const all = tiles.map((t) => t.rect[key]); return [Math.min(...all), Math.max(...all)]; };
    const [[top, low], [left, right]] = [range('top'), range('left')];
    tiles.forEach(({ el, rect }) => {
      // All set off together. What stands lower or further right has further to go: the plate closes up as it arrives.
      const [row, col] = [(rect.top - top) / (low - top || 1), (rect.left - left) / (right - left || 1)];
      const from = TILES.from;
      const to = from + TILES.len + TILES.slower * (row * 0.7 + col * 0.3);
      const far = `translate3d(0px, ${Math.round(height - top + height * (APART[0] * row + APART[1] * col))}px, 0px)`;
      const here = 'translate3d(0px, 0px, 0px)';
      part(el, [
        { offset: 0, transform: far }, { offset: from, transform: far, easing: FLOAT }, { offset: to, transform: here }, { offset: TOTAL, transform: here },
      ], from, to);

      const face = el.querySelector(el.classList.contains('is-turned') ? '.f1-face.is-back' : '.f1-face');
      let k = 0;
      for (const word of face.children) {
        const a = to - WORDS.before + k * WORDS.each;
        const b = a + WORDS.len;
        const ghost = word.classList.contains('f1-ghost'); // the gear, which has come round again
        const [away, there] = ghost ? ['scale(1.7)', 'scale(1)'] : ['translateY(0.9em)', 'translateY(0em)'];
        part(word, [
          { offset: 0, transform: away, opacity: 0 }, { offset: a, transform: away, opacity: 0, easing: OUT },
          { offset: b, transform: there, opacity: 1 }, { offset: TOTAL, transform: there, opacity: 1 },
        ], a, b);
        for (const d of word.querySelectorAll('.f1-d i')) {
          part(d, [{ offset: 0, transform: 'translateY(300%)' }, { offset: a, transform: 'translateY(300%)', easing: OUT }, { offset: b + 12, transform: 'translateY(0%)' }, { offset: TOTAL, transform: 'translateY(0%)' }], a, b + 12);
        }
        k += 1;
      }
      const light = extra(face, 'f1-light');
      const start = LIGHT.from + (rect.left / width) * 60;
      part(light, [[0, -101], [start, -101], [start + LIGHT.len, 101], [TOTAL, 101]].map(([offset, x]) => ({ offset, transform: `translateX(${x}%)` })), start, start + LIGHT.len);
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
    root.prepend(lines);
    root.append(space);
    flyOff(at);
    drawGrid(getTiles());
    bringTiles(getTiles());
  }

  /** Nothing is left running, and nothing of the change on the sheet. The copies stay for the way back. */
  function clear() {
    parts.forEach(({ a }) => a.cancel());
    parts = [];
    extras.forEach((el) => el.remove());
    extras = [];
    root.classList.remove('is-moving');
  }

  /** @param {number} h 0: the display, 1: the tiles */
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
