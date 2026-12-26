import { readBest } from '../../../devices/ipod-os.js';
import { createBlocks } from './blocks.js';
import { createBrick } from './brick.js';
import { createReader } from './reader.js';
import { createTwenty } from './twenty.js';
import TEXT from './text.js';

const GAMES = { brick: createBrick, twenty: createTwenty, blocks: createBlocks };
const HOME = 0.02; // progress: at the device up to here, as config.switchLockProgress
const LIVE = 0.999; // on the page from here on, as in ui/page.js
const TAP = 4; // LCD pixels a finger may move and still be tapping
const AGAIN = 600; // ms after the end in which a press still belongs to the lost game

/**
 * Something that takes over the iPod's screen: a game, or one of the texts under About. Loaded when it is opened.
 * @param {string} id
 * @param {{ bus: import('../../../core/bus.js').EventBus, changed: () => void, lang: () => 'zh' | 'en', title: () => string }} ctx
 */
export function openApp(id, ctx) {
  return GAMES[id] ? createRunner(id, GAMES[id](), ctx) : createReader(id, ctx);
}

/**
 * Everything the games have in common: explain, start, pause, end, best score, and one loop that only runs while
 * something moves.
 */
function createRunner(id, game, { bus, changed, lang, title }) {
  /** @type {'ready' | 'play' | 'pause' | 'over'} */
  let state = 'ready';
  let frame = 0;
  let last = 0;
  let endedAt = 0;
  /** @type {string | null} Where the visitor is: at the device, on the page, or on the way ('') */
  let place = null;
  let down = null;

  function save() {
    const best = readBest();
    if (game.score <= (best[id] || 0)) return;
    best[id] = game.score;
    try { window.localStorage.setItem('pw.best', JSON.stringify(best)); } catch { /* private browsing */ }
  }

  function tick(now) {
    frame = 0;
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    if (state === 'play' && game.step(dt)) changed();
    settle();
  }

  /** After anything has happened: is it over, does the loop have to go on? */
  function settle() {
    if (state !== 'play') return;
    if (game.over) {
      state = 'over';
      endedAt = performance.now();
      save();
      changed();
    } else if (!frame && (game.loops || game.busy)) {
      frame = requestAnimationFrame(tick);
    }
  }

  function start() {
    if (state === 'over' && performance.now() - endedAt < AGAIN) return;
    if (state !== 'pause') game.reset();
    state = 'play';
    last = performance.now();
    changed();
    settle();
  }

  function pause() {
    if (state !== 'play' || !game.loops) return;
    state = 'pause';
    game.release?.();
    cancelAnimationFrame(frame);
    frame = 0;
    changed();
  }

  /** Hand an input to the game. */
  function act(name, ...args) {
    if (state !== 'play' || !game[name]) return;
    last = frame ? last : performance.now();
    if (game[name](...args)) changed();
    settle();
  }

  const onHide = () => { if (document.hidden) pause(); };
  document.addEventListener('visibilitychange', onHide);
  const off = [
    bus.on('device:change', pause),
    bus.on('enter:progress', ({ p }) => {
      const now = p <= HOME ? 'device' : p < LIVE ? '' : 'page';
      if (now === '' || (place !== null && now !== place)) pause();
      place = now;
    }),
  ];

  /** A note over the game, its last line selected like the row of a list. */
  function note(pen, lines, action) {
    const h = lines.length * 16 + 26;
    const [x, y, w] = [44, 73 - Math.round(h / 2), 72];
    pen.clear(x - 2, y - 2, w + 4, h + 4);
    pen.frame(x, y, w, h);
    lines.forEach((line, i) => pen.text(line, 80, y + 15 + i * 16, { align: 'center' }));
    pen.fill(x + 3, y + h - 20, w - 6, 17);
    pen.text(action, 80, y + h - 8, { align: 'center', cutOut: true });
  }

  function draw(pen) {
    const text = TEXT[lang()];
    if (state === 'ready') {
      const how = !pen.touch ? 'wheel' : window.matchMedia('(hover: hover)').matches ? 'keys' : 'touch';
      pen.bar(title(), false, true);
      text.help[id][how].forEach(([label, value], i) => pen.row(i, { label, value }));
      pen.row(5, { label: text.start, more: true }, true);
      return;
    }
    game.draw(pen, state === 'play', text);
    if (state === 'pause') note(pen, [text.paused], text.resume);
    if (state === 'over') note(pen, [text.over, `${text.score} ${game.score}`, `${text.best} ${readBest()[id] || 0}`], text.again);
  }

  return {
    /** Wants the finger for itself (data-own-touch) */
    isGame: true,
    game, draw, pause,
    get state() { return state; },
    turn: (dir) => act('turn', dir),
    spin: (rad) => act('spin', rad),
    /** @param {string} name @param {boolean} isDown */
    press(name, isDown) {
      if (state === 'play') {
        if (name === 'play' && game.loops) isDown && pause();
        else act('press', name, isDown);
      } else if (isDown && (name === 'select' || name === 'play')) start();
    },
    /** @returns {boolean} whether the key is one of ours */
    key(code, isDown, repeat) {
      if (!/^(Arrow|Space$|Enter$)/.test(code)) return false;
      if (state === 'play') act('key', code, isDown, repeat);
      else if (isDown && !repeat && !code.startsWith('Arrow')) start();
      return true;
    },
    /** A finger or mouse on the page. @param {'down' | 'move' | 'up' | 'cancel' | 'hover'} type @param {number} x @param {number} y LCD pixels */
    point(type, x, y) {
      if (type === 'down') down = { x, y, still: true };
      else if (down && Math.hypot(x - down.x, y - down.y) > TAP) down.still = false;
      const tap = type === 'up' && Boolean(down?.still);
      if (state === 'play') act('point', type, x, y, tap);
      else if (tap) start();
      if (type === 'up' || type === 'cancel') down = null;
    },
    close() {
      cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange', onHide);
      for (const stop of off) stop();
      if (state !== 'ready') save();
    },
  };
}
