/**
 * The physical editions, in millimetres. To add one, add a line here; library.md lists the names for the owner.
 * tools/content/covers.mjs reads this file as well, so it must stay free of anything a browser is needed for.
 *
 * kind   case: a plastic case that opens like a book. box: cardboard, what is in it comes out at the top.
 *        sleeve: a record slides out to the right. tape: like box. flat: a digital edition, only the picture.
 * size   width, height, thickness
 * shell  colour of the plastic or cardboard; inside: when open (otherwise the same)
 * art    where the printed picture begins: distance from top, right, bottom, left
 * strip  the band with the platform's name: side, breadth, background, text colour, text
 * spine  background, text colour
 * media  what is inside, from MEDIA
 * @typedef {{
 *   name: string | { zh: string, en: string }, short?: string, kind: 'case' | 'box' | 'sleeve' | 'tape' | 'flat',
 *   size: [number, number, number], shell: string, inside?: string, art: [number, number, number, number],
 *   strip?: ['top' | 'left' | 'right' | 'tag', number, string, string, string], spine?: [string, string],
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

/** @type {Record<string, Format>} */
export const FORMATS = {
  // Games
  switch: { name: 'Nintendo Switch', kind: 'case', size: [104, 170, 11], shell: CLEAR, art: [4, 3, 4, 1], strip: ['tag', 25, '#e2001a', '#fff', 'NINTENDO SWITCH'], spine: ['#e2001a', '#fff'], media: 'switch', print: 0.1 },
  switch2: { name: 'Nintendo Switch 2', kind: 'case', size: [104, 170, 11], shell: '#d5121f', art: [4, 3, 4, 1], strip: ['top', 15, '#e2001a', '#fff', 'NINTENDO SWITCH 2'], spine: ['#e2001a', '#fff'], media: 'switch2', print: 0.45 },
  '3ds': { name: 'Nintendo 3DS', kind: 'case', square: true, size: [137, 124, 14], shell: '#f1f2f3', art: [3, 3, 3, 1], strip: ['right', 13, '#e4e5e8', '#c8102e', 'NINTENDO 3DS'], spine: ['#f1f2f3', '#c8102e'], media: '3ds', manual: true },
  ds: { name: 'Nintendo DS', kind: 'case', square: true, size: [137, 124, 16], shell: DARK, art: [3, 3, 3, 1], strip: ['left', 14, '#111013', '#fff', 'NINTENDO DS'], spine: ['#111013', '#fff'], media: 'ds', manual: true },
  gba: { name: 'Game Boy Advance', short: 'GBA', ...CARDBOARD, shell: '#4a4596', strip: ['left', 18, '#5a54ad', '#fff', 'GAME BOY ADVANCE'], spine: ['#5a54ad', '#fff'], media: 'gba' },
  gb: { name: 'Game Boy', ...CARDBOARD, shell: '#b9b8b2', strip: ['left', 18, '#cfcec8', '#2a2f7a', 'GAME BOY'], spine: ['#cfcec8', '#2a2f7a'], media: 'gb' },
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

/**
 * What is inside. size: width and height. shape: outline in the same units, round: a disc. label: where the picture
 * is printed (left, top, width, height, corner). lift: small cards come out of the case this much larger.
 */
export const MEDIA = {
  disc: { size: [120, 120], round: true },
  record: { size: [300, 300], round: true },
  umd: { size: [64, 65], color: '#d5d6da', shape: 'M3 0H61Q64 0 64 3V34A32 31 0 0 1 0 34V3Q0 0 3 0Z', label: [9, 9, 46, 46, 23], lift: 1.25 },
  switch: { size: [21, 31], color: '#3b3a40', shape: 'M2 0H19Q21 0 21 2V29Q21 31 19 31H2Q0 31 0 29V2Q0 0 2 0Z', label: [2, 5, 17, 21, 1], lift: 2.3 },
  switch2: { size: [21, 31], color: '#c9101f', shape: 'M2 0H19Q21 0 21 2V29Q21 31 19 31H2Q0 31 0 29V2Q0 0 2 0Z', label: [2, 5, 17, 21, 1], lift: 2.3 },
  vita: { size: [22, 30], color: '#232228', shape: 'M2 0H17L22 5V28Q22 30 20 30H2Q0 30 0 28V2Q0 0 2 0Z', label: [2, 6, 18, 18, 1], lift: 2.2 },
  '3ds': { size: [33, 35], color: '#d7d8dc', shape: 'M2 0H31V5H33V33Q33 35 31 35H2Q0 35 0 33V2Q0 0 2 0Z', label: [3, 7, 27, 22, 1], lift: 1.8 },
  ds: { size: [33, 35], color: '#2a292e', shape: 'M2 0H31Q33 0 33 2V33Q33 35 31 35H4L0 31V2Q0 0 2 0Z', label: [3, 5, 27, 23, 1], lift: 1.8 },
  gba: { size: [57, 35], color: '#45444c', shape: 'M3 0H54Q57 0 57 3V9H55V35H2V9H0V3Q0 0 3 0Z', label: [7, 9, 43, 20, 1.5], grip: [14, 2, 29, 4] },
  gb: { size: [57, 65], color: '#a9a8a3', shape: 'M2 0H48V4H57V63Q57 65 55 65H2Q0 65 0 63V2Q0 0 2 0Z', label: [7, 18, 43, 37, 2], grip: [8, 6, 34, 7] },
  tape: { size: [64, 100], color: '#e9e6dd', shape: 'M2 0H62Q64 0 64 2V98Q64 100 62 100H2Q0 100 0 98V2Q0 0 2 0Z', label: [6, 6, 40, 88, 2] },
};
