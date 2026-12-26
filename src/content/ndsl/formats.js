/**
 * The physical editions, in millimetres. To add one, add a line here; library.md lists the names for the owner.
 * tools/content/covers.mjs reads this file as well, so it must stay free of anything a browser is needed for.
 *
 * kind   case: a plastic case that opens like a book. box: cardboard, what is in it comes out at the top.
 *        sleeve: a record slides out to the right. tape: like box. flat: a digital edition, only the picture.
 * size   width, height, thickness
 * shell  colour of the plastic or cardboard; inside: when open (otherwise the same)
 * art    where the printed picture begins: distance from top, right, bottom, left
 * strip  the band with the platform's name: side, breadth, background, text colour, text, letters' size in mm
 * align  where the text stands in a band at the top or bottom, if not at its beginning
 * badge  a small plate printed on the picture: left, top, width, height, background, HTML
 * spine  background, text colour
 * media  what is inside, from media.js
 * @typedef {{
 *   name: string | { zh: string, en: string }, short?: string | { zh: string, en: string }, kind: 'case' | 'box' | 'sleeve' | 'tape' | 'flat',
 *   size: [number, number, number], shell: string, inside?: string, art: [number, number, number, number],
 *   strip?: ['top' | 'bottom' | 'left' | 'right' | 'tag', number, string, string, string, number?], align?: 'center' | 'end',
 *   badge?: [number, number, number, number, string, string], spine?: [string, string],
 *   media?: string, manual?: boolean, print?: number, square?: boolean, shelf?: number
 * }} Format  short: for narrow labels. manual: a booklet in the lid. print: the lid is see-through and shows the back of
 *   the cover, with this much of the plastic's colour over it. square: takes a square picture, not an upright one.
 *   shelf: drawn smaller than life next to the others
 */

const [DARK, CLEAR] = ['#1c1b1f', '#dbe0e4'];
const DVD = { kind: 'case', size: [135, 190, 14], art: [3, 3, 3, 1], media: 'disc' };
const BLU = { kind: 'case', size: [135, 171, 13], media: 'disc', print: 0.5 };
const SONY = { ...BLU, art: [7, 3, 4, 1] };
const FILM = { ...BLU, art: [2, 3, 5, 1] }; // the name is moulded into the plastic above the picture
const JEWEL = { kind: 'case', square: true, size: [142, 125, 10], shell: CLEAR, inside: DARK, art: [2, 2, 2, 14], media: 'disc', print: 0 };
const CARDBOARD = { kind: 'box', square: true, size: [127, 127, 22], art: [0, 0, 0, 0] };
const LYING = { kind: 'box', square: true, size: [179, 125, 32], shelf: 0.8 }; // Super NES and Nintendo 64 outside Japan

const SILVER = 'linear-gradient(90deg, #92949c, #e0e1e6)';
const GBC = `GAME BOY ${['#e0245e', '#9a4fe0', '#45b649', '#f2b705', '#1f9fd6'].map((c, i) => `<i style="color:${c}">${'COLOR'[i]}</i>`).join('')}`;
const FOUR = `<svg viewBox="0 0 20 13" aria-hidden="true">${[['#4a68c8', 10, 3.6], ['#d8342f', 14.2, 6.5], ['#efc131', 10, 9.4], ['#3f9f58', 5.8, 6.5]].map(([c, x, y]) => `<ellipse cx="${x}" cy="${y}" rx="2.9" ry="2" transform="rotate(-24 ${x} ${y})" fill="${c}"/>`).join('')}</svg>`;
const SIXTY_FOUR = '<span style="font-size:.3em">NINTENDO</span><span><i style="color:#1f7a3d">6</i><i style="color:#c8202f">4</i></span>';

/** @type {Record<string, Format>} */
export const FORMATS = {
  // Nintendo's consoles. Sizes measured by collectors, proportions checked against scans of the boxes. Boxes differ by
  // region: the plain names are those sold in America, Europe and Hong Kong, -jp the Japanese ones.
  fc: { name: { zh: 'FC 红白机', en: 'Famicom' }, kind: 'box', square: true, size: [137, 95, 20], shell: '#efe5cb', art: [6, 6, 3, 6], strip: ['bottom', 14, '#efe5cb', '#a3172b', 'FAMILY COMPUTER'], spine: ['#a3172b', '#fff'], media: 'fc' },
  nes: { name: 'NES', kind: 'box', size: [127, 178, 23], shell: '#17161a', art: [0, 0, 0, 0], strip: ['bottom', 17, '#17161a', '#f1efe9', 'NINTENDO ENTERTAINMENT SYSTEM', 5.1], align: 'center', spine: ['#17161a', '#fff'], media: 'nes' },
  sfc: { name: { zh: 'SFC 超级任天堂', en: 'Super Famicom' }, kind: 'box', size: [104, 188, 28], shell: '#d9d8de', art: [0, 0, 0, 0], strip: ['top', 18, '#d9d8de', '#2b2a30', 'SUPER FAMICOM', 7], badge: [80, 2.5, 20, 13, '#17161a', FOUR], spine: ['#d9d8de', '#2b2a30'], media: 'sfc' },
  snes: { name: 'SNES', ...LYING, shell: '#17161a', art: [3, 17, 0, 0], strip: ['bottom', 18, '#17161a', '#e0282f', 'SUPER NINTENDO', 11], align: 'end', spine: ['#17161a', '#fff'], media: 'snes' },
  n64: { name: 'Nintendo 64', short: 'N64', ...LYING, shell: '#c21f2c', art: [0, 0, 0, 0], strip: ['right', 32, 'linear-gradient(180deg, #f0b323, #dd2a2f 58%, #b5122b)', '#fff', 'NINTENDO 64', 13], spine: ['#b5122b', '#fff'], media: 'n64' },
  'n64-jp': { name: { zh: 'Nintendo 64（日版）', en: 'Nintendo 64 (Japan)' }, short: { zh: 'N64 日版', en: 'N64 (JP)' }, kind: 'box', size: [134, 187, 27], shell: '#efede7', art: [0, 0, 0, 0], badge: [106, 6, 22, 20, '#fff', SIXTY_FOUR], spine: ['#efede7', '#1f3f94'], media: 'n64' },
  gc: { name: 'GameCube', ...DVD, shell: DARK, strip: ['top', 15, '#17161a', '#fff', 'NINTENDO GAMECUBE'], align: 'center', spine: ['#17161a', '#fff'], media: 'mini', manual: true },
  'gc-jp': { name: { zh: 'GameCube（日版）', en: 'GameCube (Japan)' }, short: { zh: 'GameCube 日版', en: 'GameCube (JP)' }, kind: 'case', size: [103, 145, 14], shell: DARK, art: [2, 2, 2, 1], strip: ['top', 13, '#17161a', '#fff', 'NINTENDO GAMECUBE', 6.4], align: 'center', spine: ['#17161a', '#fff'], media: 'mini', manual: true },
  wii: { name: 'Wii', ...DVD, shell: '#f3f4f5', strip: ['top', 14, '#f3f4f5', '#8b9096', 'Wii', 11], align: 'end', spine: ['#f3f4f5', '#5d6268'], manual: true },
  wiiu: { name: 'Wii U', ...DVD, shell: '#1698cf', strip: ['top', 14, '#0f9fd8', '#fff', 'Wii U', 11], align: 'center', spine: ['#0f9fd8', '#fff'], print: 0.45 },
  switch: { name: 'Nintendo Switch', kind: 'case', size: [104, 170, 11], shell: CLEAR, art: [4, 3, 4, 1], strip: ['tag', 25, '#e2001a', '#fff', 'NINTENDO<br>SWITCH'], spine: ['#e2001a', '#fff'], media: 'switch', print: 0.1 },
  switch2: { name: 'Nintendo Switch 2', kind: 'case', size: [104, 170, 11], shell: '#d5121f', art: [4, 3, 4, 1], strip: ['top', 15, '#e2001a', '#fff', 'NINTENDO SWITCH 2'], spine: ['#e2001a', '#fff'], media: 'switch2', print: 0.45 },
  '3ds': { name: 'Nintendo 3DS', kind: 'case', square: true, size: [137, 124, 14], shell: '#f1f2f3', art: [3, 3, 3, 1], strip: ['right', 13, '#e4e5e8', '#c8102e', 'NINTENDO 3DS'], spine: ['#f1f2f3', '#c8102e'], media: '3ds', manual: true },
  ds: { name: 'Nintendo DS', kind: 'case', square: true, size: [137, 124, 16], shell: DARK, art: [3, 3, 3, 1], strip: ['left', 14, '#111013', '#fff', 'NINTENDO DS'], spine: ['#111013', '#fff'], media: 'ds', manual: true },
  gba: { name: 'Game Boy Advance', short: 'GBA', ...CARDBOARD, shell: '#b7b9c0', strip: ['left', 18, SILVER, '#1f2230', 'GAME BOY ADVANCE'], spine: ['#d6d7de', '#1f2230'], media: 'gba' },
  'gba-jp': { name: { zh: 'Game Boy Advance（日版）', en: 'Game Boy Advance (Japan)' }, short: { zh: 'GBA 日版', en: 'GBA (JP)' }, kind: 'box', square: true, size: [135, 86, 20], shell: '#eceef1', art: [0, 0, 0, 0], strip: ['top', 14, '#eceef1', '#1f2230', 'GAME BOY ADVANCE'], spine: ['#eceef1', '#1f2230'], media: 'gba' },
  gbc: { name: 'Game Boy Color', short: 'GBC', ...CARDBOARD, shell: '#b7b9c0', strip: ['left', 18, SILVER, '#262b66', GBC, 10], spine: ['#d6d7de', '#262b66'], media: 'gbc' },
  'gbc-jp': { name: { zh: 'Game Boy Color（日版）', en: 'Game Boy Color (Japan)' }, short: { zh: 'GBC 日版', en: 'GBC (JP)' }, kind: 'box', size: [96, 120, 22], shell: '#17161a', art: [0, 0, 0, 0], strip: ['left', 15, '#17161a', '#fff', GBC, 9], spine: ['#17161a', '#fff'], media: 'gbc' },
  gb: { name: 'Game Boy', ...CARDBOARD, shell: '#b9b8b2', strip: ['left', 18, '#cfcec8', '#2a2f7a', 'GAME BOY'], spine: ['#cfcec8', '#2a2f7a'], media: 'gb' },
  'gb-jp': { name: { zh: 'Game Boy（日版）', en: 'Game Boy (Japan)' }, short: { zh: 'GB 日版', en: 'GB (JP)' }, kind: 'box', square: true, size: [88, 102, 20], shell: '#c9cbd0', art: [0, 4, 4, 4], strip: ['top', 15, '#c9cbd0', '#2a2f7a', 'GAME BOY'], spine: ['#c9cbd0', '#2a2f7a'], media: 'gb' },
  vb: { name: 'Virtual Boy', ...CARDBOARD, shell: '#17161a', strip: ['left', 20, '#17161a', '#e0202b', 'VIRTUAL BOY', 12], spine: ['#17161a', '#e0202b'], media: 'vb' },
  gw: { name: 'Game & Watch', kind: 'box', square: true, size: [150, 82, 26], shell: '#c6c9ce', art: [0, 6, 6, 6], strip: ['top', 16, '#c6c9ce', '#17161a', 'GAME &amp; WATCH', 8], spine: ['#c6c9ce', '#17161a'], media: 'gw', shelf: 0.92 },
  // Other games
  ps1: { name: 'PlayStation', ...JEWEL, art: [2, 2, 2, 1], strip: ['left', 15, '#111013', '#fff', 'PLAYSTATION'], spine: ['#111013', '#fff'] },
  ps2: { name: 'PlayStation 2', ...DVD, shell: DARK, strip: ['top', 15, '#111013', '#9db8ff', 'PLAYSTATION 2'], spine: ['#111013', '#9db8ff'], manual: true },
  ps3: { name: 'PlayStation 3', ...SONY, shell: CLEAR, strip: ['top', 14, '#111013', '#fff', 'PLAYSTATION 3'], spine: ['#111013', '#fff'], print: 0.1 },
  ps4: { name: 'PlayStation 4', ...SONY, shell: '#1259b5', strip: ['top', 14, '#0b469b', '#fff', 'PLAYSTATION 4'], spine: ['#0b469b', '#fff'] },
  ps5: { name: 'PlayStation 5', ...SONY, shell: '#1b6fd1', strip: ['top', 14, '#fff', '#111013', 'PLAYSTATION 5'], spine: ['#fff', '#111013'] },
  psp: { name: 'PSP', kind: 'case', size: [104, 177, 14], shell: CLEAR, art: [4, 3, 4, 1], strip: ['top', 15, '#26262b', '#fff', 'PSP'], spine: ['#26262b', '#fff'], media: 'umd', print: 0.1 },
  vita: { name: 'PS Vita', kind: 'case', size: [105, 135, 13], shell: '#1f79cf', art: [5, 3, 4, 1], strip: ['top', 12, '#0b57ab', '#fff', 'PS VITA'], spine: ['#0b57ab', '#fff'], media: 'vita', print: 0.5 },
  xbox: { name: 'Xbox', ...SONY, shell: '#3f9b35', strip: ['top', 14, '#107c10', '#fff', 'XBOX'], spine: ['#107c10', '#fff'] },
  pc: { name: { zh: 'PC 光盘版', en: 'PC disc' }, ...DVD, shell: DARK, strip: ['top', 11, '#e8e8ea', '#111013', 'PC DVD-ROM'], spine: ['#e8e8ea', '#111013'], manual: true },
  // Films and anime
  bluray: { name: { zh: '蓝光', en: 'Blu-ray' }, ...FILM, shell: '#1f86d8', strip: ['top', 13, '#1f86d8', '#fff', 'BLU-RAY'], spine: ['#111013', '#fff'] },
  uhd: { name: '4K UHD', ...FILM, print: undefined, manual: true, shell: DARK, strip: ['top', 13, '#1c1b1f', '#e7c873', '4K ULTRA HD'], spine: ['#111013', '#e7c873'] },
  dvd: { name: 'DVD', ...DVD, shell: DARK, spine: ['#111013', '#fff'], manual: true },
  // Music
  cd: { name: 'CD', ...JEWEL, spine: ['#f4f4f2', '#111013'] },
  vinyl: { name: { zh: '黑胶唱片', en: 'Vinyl' }, kind: 'sleeve', square: true, size: [315, 315, 5], shell: '#eceae4', art: [0, 0, 0, 0], spine: ['#eceae4', '#111013'], media: 'record', shelf: 0.55 },
  cassette: { name: { zh: '磁带', en: 'Cassette' }, kind: 'tape', size: [69, 109, 17], shell: CLEAR, art: [2, 2, 2, 2], spine: ['#f4f4f2', '#111013'], media: 'tape' },
  // Anything
  digital: { name: { zh: '数字版', en: 'Digital' }, kind: 'flat', size: [104, 154, 0], shell: '#fff', art: [3, 3, 3, 3] },
};
