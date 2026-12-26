/**
 * The cells of the wheel's display, in its own units (384 x 228): which there are in the state it is in, and where.
 * Together they cover everything drawn by devices/f1-dash.js, so that turning them all over clears the display.
 * @typedef {{ rect: [number, number, number, number], role: 'gear' | 'lap' | 'row' | '' }} Cell
 */

/** @type {(rect: Cell['rect'], role?: Cell['role']) => Cell} */
const cell = (rect, role = '') => ({ rect, role });

const HEADER = [
  cell([26, 8, 118, 32]), cell([26, 42, 118, 20]), // lap time, brake balance
  cell([133.5, 12, 119, 12]), cell([160.5, 34, 66, 77], 'gear'), // hybrid motor
  cell([254, 8, 96, 32]), cell([254, 42, 96, 21]), cell([353, 4, 26, 211]), // gap to target, speed, battery
];
const TAGS = cell([29, 93.5, 131.5, 17.5]);

const PAGES = [
  [
    ...HEADER, TAGS, cell([26, 68, 64, 21], 'lap'), cell([9, 112, 20, 103]), cell([130, 118.5, 128, 91]),
    ...[[96, 24], [120, 25], [145, 23], [168, 24], [192, 24]].map(([y, h]) => cell([272, y, 78, h], 'row')),
  ],
  [
    ...HEADER, TAGS, cell([10, 66.5, 100, 27], 'lap'),
    ...[125, 163].flatMap((y) => [136, 193.5].map((x) => cell([x, y, 57.5, 34], 'row'))),
  ],
  [
    cell([17, 8, 90, 28]), cell([334, 8, 34, 30], 'gear'), cell([17, 38.5, 350, 4]),
    ...Array.from({ length: 10 }, (_, i) => cell([18 + 182 * (i % 2), 45 + 34 * Math.floor(i / 2), 164, 26], 'row')),
  ],
];
/** The team radio message: number, name, team, and the recording in four pieces */
const RADIO = [
  cell([21, 23, 80, 80], 'gear'), cell([109, 32, 254, 30]), cell([109, 70, 254, 26]), cell([21, 112, 342, 5]),
  ...[0, 1, 2, 3].map((i) => cell([23.5 + 84 * i, 128, 84, 76], 'row')),
];

const apart = ([x, y, w, h], [u, v, s, t]) => x + w <= u || u + s <= x || y + h <= v || v + t <= y;

/** @param {{ page: number, popup: object | null, radio: number | null }} dash @returns {Cell[]} */
export function cellsOf({ page, popup, radio }) {
  if (radio !== null) return RADIO;
  if (!popup) return PAGES[page];
  // A message lies on top of whole cells.
  const box = cell(page === 2 ? [9, 111, 366, 107] : [30, 111, 242, 107]);
  return [...PAGES[page].filter(({ rect }) => apart(rect, box.rect)), box];
}

/**
 * Which cell turns into which tile: the gear into the selected project, the lap counter into what is in progress, the
 * rows of the table into the rest. Pages without one of these give another cell.
 * @param {Cell[]} cells @param {('gear' | 'lap' | 'row')[]} roles one for each tile
 * @returns {(Cell | undefined)[]} for each tile
 */
export function assign(cells, roles) {
  const free = [...cells.filter((c) => c.role === 'row'), ...cells.filter((c) => !c.role)];
  const special = roles.map((role) => (role === 'row' ? undefined : cells.find((c) => c.role === role)));
  const rows = roles.map((role) => (role === 'row' ? free.shift() : undefined));
  return roles.map((_, i) => special[i] || rows[i] || free.shift());
}
