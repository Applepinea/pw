/**
 * The start screen's grid, as on Windows Phone: square cells with narrow gaps, tiles of 1 x 1 (small), 2 x 2 (medium)
 * and 4 x 2 (wide), each in the first place it fits.
 */
const SPAN = { small: [1, 1], medium: [2, 2], wide: [4, 2] };
const GAP = 0.12; // of a cell
const MAX_CELL = 146; // more on very large screens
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
  return { spots, cols, rows: Math.max(...spots.map((s) => s.y + s.h)) };
}

/**
 * The number of columns that gives the largest tiles, everything in whole pixels.
 * @param {string[]} sizes
 * @param {{ width: number, height: number, full: number }} room height: what the phone's bars never cover, full: with
 *   what is behind them. An upright phone may use that too, as the page scrolls on.
 * @returns {{ cell: number, gap: number, left: number, top: number, width: number, height: number,
 *   rects: { left: number, top: number, width: number, height: number }[] }}
 */
export function layout(sizes, { width, height, full }) {
  const most = Math.max(MAX_CELL, height * 0.15);
  const fit = [4, 6].map((cols) => {
    const plan = pack(sizes, cols);
    const side = Math.max(20, width * 0.05);
    const units = (n) => n + (n - 1) * GAP;
    const wide = (width - side * 2) / units(cols);
    const high = ((width < height ? full : height) - TOP - BOTTOM) / units(plan.rows);
    return { ...plan, cell: Math.floor(Math.min(most, wide, high)) };
  }).reduce((a, b) => (b.cell > a.cell || (b.cell === a.cell && b.rows < a.rows) ? b : a));
  const { cell, spots, cols, rows } = fit;
  const gap = Math.round(cell * GAP);
  const size = (n) => n * cell + (n - 1) * gap;
  const left = Math.round((width - size(cols)) / 2);
  const top = Math.max(TOP, Math.round((height - size(rows)) / 2));
  return {
    cell, gap, left, top, width: size(cols), height: size(rows),
    rects: spots.map((s) => ({ left: left + s.x * (cell + gap), top: top + s.y * (cell + gap), width: size(s.w), height: size(s.h) })),
  };
}
