/** 2048: slide everything one way, equal numbers join. Four by four, wide tiles because the screen is wide. */
const [X, Y, W, H, GAP] = [5, 22, 36, 24, 2]; // LCD pixels
const SLIDE = 0.1; // seconds
const TURNS = 4; // clicks of the wheel for one move
const SWIPE = 10; // LCD pixels
const FORGET = 500; // ms after which the wheel starts counting anew

/** Cell k from the edge that everything slides to, in one of the four lines. */
const cell = {
  left: (line, k) => line * 4 + k,
  right: (line, k) => line * 4 + 3 - k,
  up: (line, k) => k * 4 + line,
  down: (line, k) => (3 - k) * 4 + line,
};
const spot = (i) => [X + (i % 4) * (W + GAP), Y + Math.floor(i / 4) * (H + GAP)];

export function createTwenty() {
  /** @type {number[]} */
  let board = [];
  /** @type {{ from: number, to: number, value: number }[] | null} Tiles on their way */
  let sliding = null;
  let t = 0;
  let dead = false;
  let turned = 0;
  let turnedAt = 0;
  /** @type {{ x: number, y: number } | null} */
  let from = null;

  function add() {
    const free = board.flatMap((v, i) => (v ? [] : [i]));
    board[free[Math.floor(Math.random() * free.length)]] = Math.random() < 0.9 ? 2 : 4;
  }

  const stuck = () => board.every((v, i) => v && (i % 4 === 3 || board[i + 1] !== v) && board[i + 4] !== v);

  /** @param {'left' | 'right' | 'up' | 'down'} way */
  function move(way) {
    const next = Array(16).fill(0);
    const moves = [];
    for (let line = 0; line < 4; line += 1) {
      let k = 0; // next free place
      let open = -1; // tile that may still be joined
      for (let n = 0; n < 4; n += 1) {
        const i = cell[way](line, n);
        const value = board[i];
        if (!value) continue;
        if (open >= 0 && next[open] === value) {
          next[open] *= 2;
          game.score += next[open];
          moves.push({ from: i, to: open, value });
          open = -1;
        } else {
          open = cell[way](line, k);
          k += 1;
          next[open] = value;
          moves.push({ from: i, to: open, value });
        }
      }
    }
    if (moves.every((m) => m.from === m.to)) return false;
    board = next;
    add();
    dead = stuck();
    sliding = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? null : moves;
    t = 0;
    return true;
  }

  function tile(pen, value, x, y) {
    const dark = value >= 128;
    const edge = value >= 16 ? 2 : 1; // the bigger the number, the heavier the tile
    pen.fill(x, y, W, H);
    if (!dark) pen.clear(x + edge, y + edge, W - edge * 2, H - edge * 2);
    for (const [cx, cy] of [[0, 0], [W - 1, 0], [0, H - 1], [W - 1, H - 1]]) pen.clear(x + cx, y + cy, 1, 1);
    pen.text(String(value), x + W / 2 + 0.5, y + 16, { align: 'center', cutOut: dark });
  }

  const game = {
    loops: false,
    score: 0,
    get busy() { return Boolean(sliding); },
    get over() { return dead && !sliding; },
    get board() { return board; },
    reset() {
      board = Array(16).fill(0);
      [game.score, sliding, dead, turned] = [0, null, false, 0];
      add();
      add();
    },
    step(dt) {
      if (!sliding) return false;
      t += dt / SLIDE;
      if (t >= 1) sliding = null;
      return true;
    },
    turn(dir) {
      const now = performance.now();
      if (now - turnedAt > FORGET || turned * dir < 0) turned = 0;
      turnedAt = now;
      turned += dir;
      if (Math.abs(turned) < TURNS) return false;
      turned = 0;
      return move(dir > 0 ? 'down' : 'up');
    },
    press(name, down) {
      return down && (name === 'prev' || name === 'next') && move(name === 'prev' ? 'left' : 'right');
    },
    key(code, down, repeat) {
      return down && !repeat && code.startsWith('Arrow') && move(code.slice(5).toLowerCase());
    },
    point(type, x, y) {
      if (type === 'down') from = { x, y };
      else if (type !== 'move') from = null;
      if (!from) return false;
      const [dx, dy] = [x - from.x, y - from.y];
      if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE) return false;
      from = null; // one move per swipe, as soon as its direction is clear
      return move(Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down');
    },
    draw(pen) {
      pen.bar(String(game.score), true, true);
      for (let i = 0; i < 16; i += 1) {
        const [x, y] = spot(i);
        if (sliding || !board[i]) pen.fill(x + W / 2 - 1, y + H / 2 - 1, 2, 2);
      }
      if (sliding) {
        const s = 1 - (1 - t) ** 2;
        for (const { from: a, to: b, value } of sliding) {
          const [[ax, ay], [bx, by]] = [spot(a), spot(b)];
          tile(pen, value, Math.round(ax + (bx - ax) * s), Math.round(ay + (by - ay) * s));
        }
      } else board.forEach((value, i) => value && tile(pen, value, ...spot(i)));
    },
  };
  return game;
}
