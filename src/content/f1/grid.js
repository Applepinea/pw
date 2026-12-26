/**
 * The wall: square cells side by side without gaps, over the whole window, as on a Smartisan phone. The tiles lie on
 * it as on Windows Phone: 1 x 1 (small), 2 x 2 (medium) and 4 x 2 (wide), each in the first place it fits. Every cell
 * that is left is an empty block.
 */
const SPAN = { small: [1, 1], medium: [2, 2], wide: [4, 2] };
const MAX_CELL = 160; // more on very large screens
const TOP = 72; // the logo
const BOTTOM = 72; // the round arrow

/** @param {string[]} sizes @param {number} cols */
function pack(sizes, cols) {
  const taken = new Set();
  const spots = sizes.map((size) => {
    const [w, h] = SPAN[size] || SPAN.medium;
    const cells = (x, y) => Array.from({ length: w * h }, (_, i) => `${x + (i % w)},${y + Math.floor(i / w)}`);
    for (let y = 0; ; y += 1) {
      for (let x = 0; x + w <= cols; x += 1) {
        const mine = cells(x, y);
        if (mine.some((c) => taken.has(c))) continue;
        mine.forEach((c) => taken.add(c));
        return { x, y, w, h };
      }
    }
  });
  return { spots, taken, cols, rows: Math.max(...spots.map((s) => s.y + s.h)) };
}

/**
 * The number of columns that gives the largest tiles, all edges on whole pixels.
 * @param {string[]} sizes
 * @param {{ width: number, height: number, full: number }} room height: what the phone's bars never cover, full: with
 *   what is behind them. An upright phone may use that too, as the page scrolls on.
 * @typedef {{ left: number, top: number, width: number, height: number }} Rect
 * @returns {{ cols: number, wide: number, cell: number, left: number, top: number, width: number, height: number,
 *   rects: Rect[], blanks: Rect[], across: number[], down: number[] }}
 *   wide, cell: width and height of a cell; across, down: where the seams are
 */
export function layout(sizes, { width, height, full }) {
  const most = Math.max(MAX_CELL, height * 0.15);
  const { spots, taken, cols, rows, cell } = [4, 6].map((n) => {
    const plan = pack(sizes, n);
    return { ...plan, cell: Math.floor(Math.min(most, width / n, ((width < height ? full : height) - TOP - BOTTOM) / plan.rows)) };
  }).reduce((a, b) => (b.cell > a.cell || (b.cell === a.cell && b.rows < a.rows) ? b : a));
  // Rather from edge to edge, with cells a little wider than high, than a sliver of a block at either side
  const wide = width - cols * cell < cell * 0.6 ? width / cols : cell;
  const left = Math.round((width - cols * wide) / 2);
  const top = Math.max(TOP, Math.round((height - rows * cell) / 2));
  const x = (i) => Math.round(left + i * wide);
  const y = (j) => top + j * cell;
  const rect = (i, j, w, h) => ({ left: x(i), top: y(j), width: x(i + w) - x(i), height: h * cell });
  const range = (from, to) => Array.from({ length: to - from }, (_, i) => from + i);
  const columns = range(Math.floor(-left / wide + 0.01), Math.ceil((width - left) / wide - 0.01));
  const lines = range(Math.floor(-top / cell), Math.ceil((full - top) / cell));
  return {
    cols, wide, cell, left, top, width: x(cols) - left, height: rows * cell,
    rects: spots.map((s) => rect(s.x, s.y, s.w, s.h)),
    blanks: lines.flatMap((j) => columns.filter((i) => !taken.has(`${i},${j}`)).map((i) => rect(i, j, 1, 1))),
    across: columns.slice(1).map(x),
    down: lines.slice(1).map(y),
  };
}
