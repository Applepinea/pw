/** Falling pieces of four squares; full rows disappear. Uses the whole height of the LCD, so it has no title bar. */
const [COLS, ROWS, SIZE] = [10, 20, 6]; // squares; SIZE in LCD pixels, one of them the gap
const [X, Y] = [51, 4];
const LOCK = 0.45; // seconds a piece can still be moved after landing
const FLASH = 0.16;
const POINTS = [0, 100, 300, 500, 800];
const DRAG = { x: 9, y: 7, flick: 16, ms: 260 }; // LCD pixels for one step; a flick lets the piece drop

/** Size of the box it turns in, its squares, and how they are drawn */
const PIECES = [
  { n: 4, at: [[0, 1], [1, 1], [2, 1], [3, 1]], look: 1 },
  { n: 2, at: [[0, 0], [1, 0], [0, 1], [1, 1]], look: 0 },
  { n: 3, at: [[1, 0], [0, 1], [1, 1], [2, 1]], look: 2 },
  { n: 3, at: [[1, 0], [2, 0], [0, 1], [1, 1]], look: 1 },
  { n: 3, at: [[0, 0], [1, 0], [1, 1], [2, 1]], look: 1 },
  { n: 3, at: [[0, 0], [0, 1], [1, 1], [2, 1]], look: 2 },
  { n: 3, at: [[2, 0], [0, 1], [1, 1], [2, 1]], look: 0 },
];
/** Places tried when there is no room to turn */
const KICKS = [[0, 0], [-1, 0], [1, 0], [0, -1], [-2, 0], [2, 0]];

export function createBlocks() {
  /** @type {number[][]} 0 = empty, else 1 + look */
  let grid = [];
  let bag = [];
  let piece = null;
  let next = null;
  let [lines, fall, rest, slips, flash] = [0, 0, 0, 0, 0];
  /** @type {{ x: number, y: number, y0: number, t0: number } | null} */
  let finger = null;

  const level = () => Math.floor(lines / 10) + 1;
  const emptyRow = () => Array(COLS).fill(0);
  const free = (at, px, py) => at.every(([x, y]) => x + px >= 0 && x + px < COLS && y + py < ROWS && !grid[y + py]?.[x + px]);

  function draw7() {
    if (!bag.length) bag = PIECES.map((p) => [Math.random(), p]).sort((a, b) => a[0] - b[0]).map((p) => p[1]);
    return bag.pop();
  }

  function spawn() {
    const p = next || draw7();
    next = draw7();
    piece = { ...p, x: Math.floor((COLS - p.n) / 2), y: p.n === 4 ? -1 : 0 };
    [fall, rest, slips, finger] = [0, 0, 0, null];
    game.over = !free(piece.at, piece.x, piece.y);
  }

  function shift(dx, dy) {
    if (flash || !free(piece.at, piece.x + dx, piece.y + dy)) return false;
    piece.x += dx;
    piece.y += dy;
    if (dy) rest = 0;
    else slip();
    return true;
  }

  /** Moving a landed piece gives it more time, but not for ever. */
  function slip() {
    if (slips < 10) rest = 0;
    slips += 1;
  }

  function rotate(way = 1) {
    if (flash) return false;
    const n = piece.n - 1;
    const at = piece.at.map(([x, y]) => (way > 0 ? [n - y, x] : [y, n - x]));
    const kick = KICKS.find(([dx, dy]) => free(at, piece.x + dx, piece.y + dy));
    if (!kick) return false;
    piece.at = at;
    piece.x += kick[0];
    piece.y += kick[1];
    slip();
    return true;
  }

  function lock() {
    for (const [x, y] of piece.at) if (grid[y + piece.y]) grid[y + piece.y][x + piece.x] = piece.look + 1;
    const full = grid.filter((row) => row.every(Boolean)).length;
    game.score += POINTS[full] * level();
    lines += full;
    if (full) flash = FLASH;
    else spawn();
  }

  function sink() {
    if (!shift(0, 1)) return false;
    game.score += 1;
    fall = 0;
    return true;
  }

  function drop() {
    if (flash) return false;
    while (shift(0, 1)) game.score += 2;
    lock();
    return true;
  }

  const game = {
    loops: true,
    score: 0,
    over: false,
    get piece() { return piece; },
    get grid() { return grid; },
    reset() {
      grid = Array.from({ length: ROWS }, emptyRow);
      [bag, next, lines, flash, game.score] = [[], null, 0, 0, 0];
      spawn();
    },
    step(dt) {
      if (flash) {
        flash = Math.max(0, flash - dt);
        if (flash) return false;
        grid = grid.filter((row) => !row.every(Boolean));
        while (grid.length < ROWS) grid.unshift(emptyRow());
        spawn();
        return true;
      }
      if (!free(piece.at, piece.x, piece.y + 1)) {
        rest += dt;
        fall = 0;
        if (rest < LOCK) return false;
        lock();
        return true;
      }
      const pace = 0.8 * 0.82 ** (level() - 1);
      let moved = false;
      for (fall += dt; fall >= pace && shift(0, 1); fall -= pace) moved = true;
      return moved;
    },
    turn: (dir) => shift(dir, 0),
    press(name, down) {
      if (!down) return false;
      if (name === 'next') return drop();
      return rotate(name === 'prev' ? -1 : 1);
    },
    key(code, down, repeat) {
      if (!down) return false;
      if (code === 'ArrowLeft' || code === 'ArrowRight') return shift(code === 'ArrowLeft' ? -1 : 1, 0);
      if (code === 'ArrowDown') return sink();
      if (repeat) return false;
      return code === 'Space' ? drop() : rotate();
    },
    point(type, x, y, tap) {
      if (type === 'down') finger = { x, y, y0: y, t0: performance.now() };
      if (type === 'cancel') finger = null;
      if (type === 'up') {
        const quick = finger && y - finger.y0 > DRAG.flick && performance.now() - finger.t0 < DRAG.ms;
        finger = null;
        return tap ? rotate() : quick && drop();
      }
      let moved = false;
      while (finger && Math.abs(x - finger.x) >= DRAG.x) { // finger is gone once the piece has landed
        const way = Math.sign(x - finger.x);
        finger.x += way * DRAG.x;
        finger.y = y;
        moved = shift(way, 0) || moved;
      }
      while (finger && y - finger.y >= DRAG.y) {
        finger.y += DRAG.y;
        moved = sink() || moved;
      }
      return moved;
    },
    draw(pen, playing, text) {
      const square = (x, y, look) => {
        pen.fill(x, y, 5, 5);
        if (look === 1) pen.clear(x + 1, y + 1, 3, 3);
        if (look === 1) pen.fill(x + 2, y + 2, 1, 1);
        if (look === 2) pen.clear(x + 2, y + 2, 1, 1);
      };
      const put = (x, y, look) => { if (y >= 0) square(X + x * SIZE, Y + y * SIZE, look); };
      const [right, bottom] = [X + COLS * SIZE, Y + ROWS * SIZE];
      pen.fill(X - 3, 3, 1, bottom - 1);
      pen.fill(right + 1, 3, 1, bottom - 1);
      pen.fill(X - 3, bottom + 1, right - X + 5, 1);

      grid.forEach((row, y) => {
        if (flash && row.every(Boolean)) return; // about to disappear
        row.forEach((v, x) => { if (v) put(x, y, v - 1); });
      });
      if (!flash) {
        let deep = 0;
        while (free(piece.at, piece.x, piece.y + deep + 1)) deep += 1;
        // Where it would land: a dot for each of its squares
        if (deep > 1) for (const [x, y] of piece.at) pen.fill(X + (x + piece.x) * SIZE + 2, Y + (y + piece.y + deep) * SIZE + 2, 1, 1);
        for (const [x, y] of piece.at) put(x + piece.x, y + piece.y, piece.look);
      }

      const facts = [[text.score, game.score, 9, 44], [text.lines, lines, 9, 84], [text.next, '', 119, 14], [text.level, level(), 119, 84]];
      pen.corner(playing, true);
      for (const [name, value, x, y] of facts) {
        pen.text(name, x, y);
        pen.text(String(value), x, y + 15);
      }
      for (const [x, y] of next.at) square(119 + x * SIZE, 22 + (y - (next.n === 4 ? 1 : 0)) * SIZE, next.look);
    },
  };
  return game;
}
