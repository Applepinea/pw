import { assign, cellsOf } from './cells.js';
import { IN, OUT } from './motion.js';

/**
 * From the wheel's display to the start screen and back. Every cell of the display is copied into a small canvas of its
 * own, exactly where it is, on a sheet in the display's colour that hides the display itself. The copies turn over around
 * their horizontal axis; on the back of some is a tile, which then grows to its place in the grid. All parts are
 * animations of the same length, so they can be turned round at any moment and stay in step.
 */
const SPREAD = 150; // between the first and the last cell
const TURN = 105; // half a turn, up to the edge
const GROW = 300;
const TOTAL = SPREAD + TURN * 2 + GROW;
const EDGE = 'cubic-bezier(0.2, 0.7, 0.4, 1)';

const appear = (from, to) => [{ opacity: 0 }, { opacity: 0, offset: from }, { opacity: 1, offset: to }, { opacity: 1 }];

/**
 * @param {{
 *   root: HTMLElement, the sheet, with the tiles on it
 *   screen: ReturnType<typeof import('../../devices/screen.js').createDeviceScreen>,
 *   getDash: () => any, state of the display
 *   place: () => { left: number, top: number, k: number },
 *   getTiles: () => { el: HTMLElement, rect: { left: number, top: number, width: number, height: number }, role: string }[],
 *   isStill: () => boolean, onRest: (open: boolean) => void,
 * }} opts
 */
export function createFlip({ root, screen, getDash, place, getTiles, isStill, onRest }) {
  /** @type {Animation[]} */
  let anims = [];
  /** @type {{ el: HTMLCanvasElement, box: number[] }[]} */
  let fronts = [];
  let open = false;

  /** Paint the display once and hand every cell its part of it. */
  function paint(at, dpr) {
    const whole = document.createElement('canvas');
    const [ox, oy] = [Math.floor(at.left * dpr), Math.floor(at.top * dpr)];
    whole.width = Math.ceil(screen.w * at.k * dpr) + 2;
    whole.height = Math.ceil(screen.h * at.k * dpr) + 2;
    const g = whole.getContext('2d');
    g.setTransform(at.k * dpr, 0, 0, at.k * dpr, at.left * dpr - ox, at.top * dpr - oy);
    screen.paint(g, { unitPx: at.k * dpr, open: 1 });
    for (const { el, box: [x, y, w, h] } of fronts) el.getContext('2d').drawImage(whole, x - ox, y - oy, w, h, 0, 0, w, h);
    whole.width = 0; // gives the memory back at once
  }

  /** @param {number} time 0: the display, TOTAL: the tiles */
  function build(time) {
    const at = place();
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const cells = cellsOf(getDash());
    const tiles = getTiles();
    const from = assign(cells, tiles.map((t) => t.role));
    const delay = ({ rect: [x, y] }) => SPREAD * Math.min(1, (y / screen.h) * 0.75 + (x / screen.w) * 0.35);
    const timing = (wait) => ({ duration: TOTAL - wait, delay: wait, fill: /** @type {const} */ ('both') });

    fronts = cells.map(({ rect: [x, y, w, h] }) => {
      const el = document.createElement('canvas');
      const [x0, y0] = [Math.floor((at.left + x * at.k) * dpr), Math.floor((at.top + y * at.k) * dpr)];
      const [x1, y1] = [Math.ceil((at.left + (x + w) * at.k) * dpr), Math.ceil((at.top + (y + h) * at.k) * dpr)];
      const box = [x0, y0, x1 - x0, y1 - y0];
      [el.width, el.height] = [box[2], box[3]];
      Object.assign(el.style, { left: `${x0 / dpr}px`, top: `${y0 / dpr}px`, width: `${box[2] / dpr}px`, height: `${box[3] / dpr}px` });
      el.className = 'f1-front';
      return { el, box };
    });
    paint(at, dpr);
    root.prepend(...fronts.map((f) => f.el));

    anims = cells.map((cell, i) => {
      const edge = TURN / (TOTAL - delay(cell));
      return fronts[i].el.animate([
        { transform: 'perspective(700px) rotateX(0deg)', opacity: 1, easing: IN },
        { transform: 'perspective(700px) rotateX(90deg)', opacity: 1, offset: edge },
        { transform: 'perspective(700px) rotateX(90deg)', opacity: 0, offset: edge },
        { transform: 'perspective(700px) rotateX(90deg)', opacity: 0 },
      ], timing(delay(cell)));
    });
    tiles.forEach(({ el, rect }, i) => {
      const cell = from[i];
      const [x, y, w, h] = cell ? cell.rect.map((v) => v * at.k) : [rect.left - at.left, rect.top - at.top, rect.width, rect.height];
      const wait = cell ? delay(cell) : SPREAD;
      const share = (ms) => ms / (TOTAL - wait);
      const shift = `translate(${at.left + x + w / 2 - rect.left - rect.width / 2}px, ${at.top + y + h / 2 - rect.top - rect.height / 2}px)`;
      const move = `${shift} perspective(700px)`;
      const face = el.querySelector('.f1-face');
      const size = `scale(${w / rect.width}, ${h / rect.height})`;
      anims.push(
        el.querySelector('.f1-plane').animate([
          { transform: `${move} rotateX(-90deg) ${size}`, opacity: 0 },
          { transform: `${move} rotateX(-90deg) ${size}`, opacity: 0, offset: share(TURN) },
          { transform: `${move} rotateX(-90deg) ${size}`, opacity: 1, offset: share(TURN), easing: EDGE },
          { transform: `${move} rotateX(0deg) ${size}`, opacity: 1, offset: share(TURN * 2), easing: OUT },
          { transform: 'translate(0px, 0px) perspective(700px) rotateX(0deg) scale(1, 1)', opacity: 1 },
        ], timing(wait)),
        // What is on the tile goes along at its full size and shows once the tile has all but grown to it.
        face.animate([
          { transform: shift }, { transform: shift, offset: share(TURN * 2), easing: OUT }, { transform: 'translate(0px, 0px)' },
        ], timing(wait)),
        face.animate(appear(share(TURN * 2 + GROW * 0.4), share(TURN * 2 + GROW * 0.8)), timing(wait)),
      );
    });
    anims.push(root.querySelector('.f1-more').animate(appear(0.75, 0.95), timing(0)));
    for (const a of anims) a.currentTime = time;
    const mine = anims;
    anims[0].onfinish = () => { // may still be on its way when the direction has changed
      const t = Number(mine[0].currentTime);
      if (anims === mine && (open ? t >= TOTAL : t <= 0)) rest();
    };
  }

  function clear() {
    const old = anims;
    anims = [];
    old.forEach((a) => a.cancel());
    fronts.forEach(({ el }) => { el.remove(); el.width = 0; });
    fronts = [];
  }

  /** Arrived on either side: nothing is left running, and nothing of the display on the sheet. */
  function rest() {
    root.classList.toggle('is-on', open);
    clear();
    onRest(open);
  }

  /** @param {boolean} to @param {boolean} [now] without the movement */
  function turn(to, now) {
    open = to;
    if (now || isStill()) return rest();
    if (!anims.length) build(to ? 0 : TOTAL);
    root.classList.add('is-on');
    for (const a of anims) {
      a.playbackRate = to ? 1 : -1;
      a.play();
    }
    return undefined;
  }

  return {
    turn,
    get moving() { return anims.length > 0; },
    /** Going back, but the camera is already leaving: be no further than this share of the way. */
    limit(share) {
      if (open || !anims.length || Number(anims[0].currentTime) <= share * TOTAL) return;
      for (const a of anims) a.currentTime = share * TOTAL;
    },
    /** The window has changed its size: go straight to the end. */
    finish() { if (anims.length) rest(); },
    dispose: clear,
  };
}
