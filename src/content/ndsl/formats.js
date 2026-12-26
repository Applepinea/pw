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
 * mark   a small sign at the other end of the band, HTML
 * badge  a small plate printed on the picture: left, top, width, height, background, HTML
 * spine  background, text colour
 * media  what is inside, from media.js
 * @typedef {{
 *   name: string | { zh: string, en: string }, short?: string | { zh: string, en: string }, kind: 'case' | 'box' | 'sleeve' | 'tape' | 'flat',
 *   size: [number, number, number], shell: string, inside?: string, art: [number, number, number, number],
 *   strip?: ['top' | 'bottom' | 'left' | 'right' | 'tag', number, string, string, string, number?], align?: 'center' | 'end', mark?: string,
 *   badge?: [number, number, number, number, string, string], spine?: [string, string],
 *   media?: string, manual?: boolean, print?: number, square?: boolean, shelf?: number, scan?: 'bare' | 'full'
 * }} Format  name: in full, also over the shelf (platforms.js). short: for narrow labels. manual: a booklet in the lid. print: the lid is see-through and shows the back of
 *   the cover, with this much of the plastic's colour over it. square: takes a square picture, not an upright one.
 *   shelf: drawn smaller than life next to the others. scan: those of this box (covers.mjs) come without the console's band
 *   (bare), or have none that could be told from the picture (full)
 */

import { FOUR, GBC, PS, SIXTY_FOUR, SWITCH, SWITCH2_BAND, VITA_BAND, swirl } from './signs.js';

const [DARK, CLEAR, BLACK] = ['#1c1b1f', '#dbe0e4', '#0b0b0d'];
const DVD = { kind: 'case', size: [135, 190, 14], art: [3, 3, 3, 1], media: 'disc' };
const BLU = { kind: 'case', size: [135, 171, 13], media: 'disc', print: 0.5 };
const SONY = { ...BLU, art: [13, 3, 6, 1] }; // the sheet is shorter than the case, bare plastic above it
const FILM = { ...BLU, art: [2, 3, 5, 1] }; // the name is moulded into the plastic above the picture
const JEWEL = { kind: 'case', square: true, size: [142, 125, 10], shell: CLEAR, inside: DARK, art: [2, 2, 2, 14], media: 'disc', print: 0 };
const TRAY = { ...JEWEL, shell: DARK }; // the black tray shows behind the hinge
const CLAMSHELL = { kind: 'case', size: [130, 180, 27], shell: '#17161a', art: [1, 1, 1, 0], media: 'md', manual: true };
const CARDBOARD = { kind: 'box', square: true, size: [127, 127, 22], art: [0, 0, 0, 0] };
const LYING = { kind: 'box', square: true, size: [179, 125, 32], shelf: 0.8 }; // Super NES and Nintendo 64 outside Japan

const DIGITAL = { kind: 'flat', size: [104, 154, 0], shell: '#fff', art: [3, 3, 3, 3] };

const SILVER = 'linear-gradient(90deg, #92949c, #e0e1e6)';

/** @type {Record<string, Format>} */
export const FORMATS = {
  // Nintendo's consoles. Sizes measured by collectors, proportions checked against scans of the boxes. Boxes differ by
  // region: the plain names are those sold in America, Europe and Hong Kong, -jp the Japanese ones.
  fc: { name: 'Family Computer', short: { zh: 'FC 红白机', en: 'Famicom' }, kind: 'box', square: true, size: [137, 95, 20], shell: '#efe5cb', art: [6, 6, 3, 6], strip: ['bottom', 14, '#efe5cb', '#a3172b', 'FAMILY COMPUTER'], spine: ['#a3172b', '#fff'], media: 'fc' },
  nes: { name: 'Nintendo Entertainment System', short: 'NES', kind: 'box', size: [127, 178, 23], shell: '#17161a', art: [0, 0, 0, 0], strip: ['bottom', 17, '#17161a', '#f1efe9', 'NINTENDO ENTERTAINMENT SYSTEM', 5.1], align: 'center', spine: ['#17161a', '#fff'], media: 'nes' },
  sfc: { name: 'Super Famicom', short: { zh: 'SFC 超级任天堂', en: 'Super Famicom' }, kind: 'box', size: [104, 188, 28], shell: '#d9d8de', art: [0, 0, 0, 0], strip: ['top', 18, '#d9d8de', '#2b2a30', 'SUPER FAMICOM', 7], badge: [80, 2.5, 20, 13, '#17161a', FOUR], spine: ['#d9d8de', '#2b2a30'], media: 'sfc' },
  snes: { name: 'Super Nintendo Entertainment System', short: 'SNES', ...LYING, shell: '#17161a', art: [3, 17, 0, 0], strip: ['bottom', 18, '#17161a', '#e0282f', 'SUPER NINTENDO', 11], align: 'end', spine: ['#17161a', '#fff'], media: 'snes' },
  n64: { name: 'Nintendo 64', short: 'N64', ...LYING, shell: '#c21f2c', art: [0, 0, 0, 0], strip: ['right', 32, 'linear-gradient(180deg, #f0b323, #dd2a2f 58%, #b5122b)', '#fff', 'NINTENDO 64', 13], spine: ['#b5122b', '#fff'], media: 'n64' },
  'n64-jp': { name: { zh: 'Nintendo 64（日版）', en: 'Nintendo 64 (Japan)' }, short: { zh: 'N64 日版', en: 'N64 (JP)' }, kind: 'box', size: [134, 187, 27], shell: '#efede7', art: [0, 0, 0, 0], badge: [106, 6, 22, 20, '#fff', SIXTY_FOUR], spine: ['#efede7', '#1f3f94'], media: 'n64' },
  gc: { name: 'Nintendo GameCube', short: 'GameCube', ...DVD, shell: DARK, strip: ['top', 15, '#17161a', '#fff', 'NINTENDO GAMECUBE'], align: 'center', spine: ['#17161a', '#fff'], media: 'mini', manual: true },
  'gc-jp': { name: { zh: 'Nintendo GameCube（日版）', en: 'Nintendo GameCube (Japan)' }, short: { zh: 'GameCube 日版', en: 'GameCube (JP)' }, kind: 'case', size: [103, 145, 14], shell: DARK, art: [2, 2, 2, 1], strip: ['top', 13, '#17161a', '#fff', 'NINTENDO GAMECUBE', 6.4], align: 'center', spine: ['#17161a', '#fff'], media: 'mini', manual: true },
  wii: { name: 'Wii', ...DVD, shell: '#f3f4f5', strip: ['top', 14, '#f3f4f5', '#8b9096', 'Wii', 11], align: 'end', spine: ['#f3f4f5', '#5d6268'], manual: true },
  wiiu: { name: 'Wii U', ...DVD, shell: '#1698cf', strip: ['top', 14, '#0f9fd8', '#fff', 'Wii U', 11], align: 'center', spine: ['#0f9fd8', '#fff'], print: 0.45 },
  switch: { name: 'Nintendo Switch', kind: 'case', size: [105, 170, 11], shell: CLEAR, art: [4.5, 5, 4.5, 1], strip: ['tag', 22, '#e60012', '#fff', SWITCH], spine: ['#e2001a', '#fff'], media: 'switch', print: 0.1 },
  switch2: { name: 'Nintendo Switch 2', kind: 'case', size: [105, 170, 11], shell: '#d5282c', art: [4.5, 5, 4.5, 1], strip: ['top', 20.5, '#e60012', '#fff', SWITCH2_BAND], align: 'center', spine: ['#e2001a', '#fff'], media: 'switch2', print: 0.45 },
  '3ds': { name: 'Nintendo 3DS', kind: 'case', square: true, size: [137, 124, 14], shell: '#f1f2f3', art: [3, 3, 3, 1], strip: ['right', 13, '#e4e5e8', '#c8102e', 'NINTENDO 3DS'], spine: ['#f1f2f3', '#c8102e'], media: '3ds', manual: true },
  ds: { name: 'Nintendo DS', kind: 'case', square: true, size: [137, 124, 16], shell: DARK, art: [3, 3, 3, 1], strip: ['left', 14, '#111013', '#fff', 'NINTENDO DS'], spine: ['#111013', '#fff'], media: 'ds', manual: true },
  gba: { name: 'Game Boy Advance', short: 'GBA', ...CARDBOARD, shell: '#b7b9c0', strip: ['left', 18, SILVER, '#1f2230', 'GAME BOY ADVANCE'], spine: ['#d6d7de', '#1f2230'], media: 'gba' },
  'gba-jp': { name: { zh: 'Game Boy Advance（日版）', en: 'Game Boy Advance (Japan)' }, short: { zh: 'GBA 日版', en: 'GBA (JP)' }, kind: 'box', square: true, scan: 'full', size: [135, 86, 20], shell: '#eceef1', art: [0, 0, 0, 0], strip: ['top', 14, '#eceef1', '#1f2230', 'GAME BOY ADVANCE'], spine: ['#eceef1', '#1f2230'], media: 'gba' },
  gbc: { name: 'Game Boy Color', short: 'GBC', ...CARDBOARD, shell: '#b7b9c0', strip: ['left', 18, SILVER, '#262b66', GBC, 10], spine: ['#d6d7de', '#262b66'], media: 'gbc' },
  'gbc-jp': { name: { zh: 'Game Boy Color（日版）', en: 'Game Boy Color (Japan)' }, short: { zh: 'GBC 日版', en: 'GBC (JP)' }, kind: 'box', size: [96, 120, 22], shell: '#17161a', art: [0, 0, 0, 0], strip: ['left', 15, '#17161a', '#fff', GBC, 9], spine: ['#17161a', '#fff'], media: 'gbc' },
  gb: { name: 'Game Boy', ...CARDBOARD, shell: '#b9b8b2', strip: ['left', 18, '#cfcec8', '#2a2f7a', 'GAME BOY'], spine: ['#cfcec8', '#2a2f7a'], media: 'gb' },
  'gb-jp': { name: { zh: 'Game Boy（日版）', en: 'Game Boy (Japan)' }, short: { zh: 'GB 日版', en: 'GB (JP)' }, kind: 'box', square: true, size: [88, 102, 20], shell: '#c9cbd0', art: [0, 4, 4, 4], strip: ['top', 15, '#c9cbd0', '#2a2f7a', 'GAME BOY'], spine: ['#c9cbd0', '#2a2f7a'], media: 'gb' },
  vb: { name: 'Virtual Boy', ...CARDBOARD, shell: '#17161a', strip: ['left', 20, '#17161a', '#e0202b', 'VIRTUAL BOY', 12], spine: ['#17161a', '#e0202b'], media: 'vb' },
  gw: { name: 'Game & Watch', kind: 'box', square: true, size: [150, 82, 26], shell: '#c6c9ce', art: [0, 6, 6, 6], strip: ['top', 16, '#c6c9ce', '#17161a', 'GAME &amp; WATCH', 8], spine: ['#c6c9ce', '#17161a'], media: 'gw', shelf: 0.92 },
  // Sony. PlayStation 3 boxes had a strip down the side until 2009, then one across the top.
  ps1: { name: 'PlayStation', short: 'PS1', ...TRAY, strip: ['left', 16, BLACK, '#fff', 'PlayStation', 13], mark: PS, spine: [BLACK, '#fff'] },
  'ps1-jp': { name: { zh: 'PlayStation（日版）', en: 'PlayStation (Japan)' }, short: { zh: 'PS1 日版', en: 'PS1 (JP)' }, ...TRAY, badge: [119, 7, 15, 15, BLACK, `${PS}<span style="font-size:.2em;color:#fff">PlayStation</span>`], spine: ['#f4f4f2', '#111013'] },
  ps2: { name: 'PlayStation 2', ...DVD, shell: DARK, strip: ['top', 16, BLACK, '#fff', 'PlayStation 2', 10], mark: PS, spine: [BLACK, '#fff'], manual: true },
  ps3: { name: 'PlayStation 3', ...SONY, shell: CLEAR, strip: ['top', 12, 'linear-gradient(180deg, #060607, #34353b)', '#fff', 'PS3', 10], spine: [BLACK, '#fff'], print: 0.1 },
  'ps3-old': { name: { zh: 'PlayStation 3（早期）', en: 'PlayStation 3 (early)' }, short: { zh: 'PS3 早期', en: 'PS3 (early)' }, ...SONY, shell: CLEAR, strip: ['left', 11, 'linear-gradient(90deg, #060607 78%, #9b9da5)', '#e4e5ea', 'PLAYSTATION 3', 7.6], mark: PS, spine: [BLACK, '#fff'], print: 0.1 },
  ps4: { name: 'PlayStation 4', ...SONY, shell: '#1259b5', strip: ['top', 14, '#0b469b', '#fff', 'PLAYSTATION 4'], spine: ['#0b469b', '#fff'] },
  ps5: { name: 'PlayStation 5', ...SONY, shell: '#1b6fd1', strip: ['top', 14, '#fff', '#111013', 'PLAYSTATION 5'], spine: ['#fff', '#111013'] },
  psp: { name: 'PlayStation Portable', short: 'PSP', kind: 'case', size: [105, 176, 15], shell: CLEAR, art: [2, 3, 2, 1], strip: ['top', 11.5, 'linear-gradient(180deg, #17181b, #3a3b41)', '#fff', 'PSP', 8.6], mark: PS, spine: ['#1d1e22', '#fff'], media: 'umd', print: 0.1 },
  vita: { name: 'PlayStation Vita', short: 'PS Vita', kind: 'case', size: [105, 135, 12], shell: '#2b7fc9', art: [3.5, 3, 3.5, 1], strip: ['top', 10.4, 'linear-gradient(90deg, #20488c, #0a88d2)', '#fff', VITA_BAND], spine: ['#164f9c', '#fff'], media: 'vita', print: 0.5 },
  // Sega. The plain names are again the ones sold outside Japan: tall jewel cases, a white strip for the Saturn in America
  saturn: { name: 'Sega Saturn', ...TRAY, square: false, size: [140, 213, 15], art: [3, 3, 3, 13], strip: ['left', 21, 'linear-gradient(180deg, #fff, #c3c7cf)', '#24262c', 'SEGA SATURN', 18], spine: ['#e9ebee', '#24262c'], shelf: 0.88 },
  'saturn-jp': { name: { zh: 'Sega Saturn（日版）', en: 'Sega Saturn (Japan)' }, short: { zh: 'Sega Saturn 日版', en: 'Sega Saturn (JP)' }, ...TRAY, strip: ['left', 13, 'linear-gradient(90deg, #97803f, #efe0ab 60%, #c3a75f)', '#17161a', 'SEGA SATURN', 9.6], spine: ['#d3b86f', '#17161a'] },
  md: { name: 'Sega Mega Drive', short: 'Mega Drive', ...CLAMSHELL, strip: ['left', 23, 'radial-gradient(circle, #4b92d8 28%, #0000 32%) 0 0 / calc(var(--mm) * 3) calc(var(--mm) * 3), #1d5fae', '#fff', 'MEGA DRIVE', 19], spine: ['#1d5fae', '#fff'] },
  'md-jp': { name: { zh: 'Sega Mega Drive（日版）', en: 'Sega Mega Drive (Japan)' }, short: { zh: 'Mega Drive 日版', en: 'Mega Drive (JP)' }, ...CLAMSHELL, strip: ['top', 10, '#fbfbf8', '#2c55a8', 'Mega Drive Cartridge', 6.4], spine: ['#fbfbf8', '#17161a'] },
  dc: { name: 'Sega Dreamcast', short: 'Dreamcast', ...TRAY, scan: 'bare', art: [2, 2, 2, 25], badge: [14, 2, 16, 121, 'none', `<svg viewBox="0 0 16 121" aria-hidden="true"><path fill="#0b0b0d" d="M0 0H16C11 34 11 87 16 121H0Z"/><text transform="translate(9.4 80) rotate(-90)" font-size="9.6" font-weight="400" letter-spacing="0" fill="#fff">Dreamcast</text><g transform="translate(1.6 84) scale(.45)">${swirl('#ef6a1f')}</g></svg>`], spine: [BLACK, '#fff'] },
  'dc-jp': { name: { zh: 'Sega Dreamcast（日版）', en: 'Sega Dreamcast (Japan)' }, short: { zh: 'Dreamcast 日版', en: 'Dreamcast (JP)' }, ...TRAY, badge: [118, 2, 22, 24, '#e85d1c', `<svg viewBox="0 0 20 20" aria-hidden="true" style="width:66%">${swirl('#fff')}</svg><span style="font-size:.3em;font-weight:700;color:#fff">Dreamcast</span>`], spine: ['#e85d1c', '#fff'] },
  // Other games
  xbox: { name: 'Xbox', ...SONY, shell: '#3f9b35', strip: ['top', 14, '#107c10', '#fff', 'XBOX'], spine: ['#107c10', '#fff'] },
  pc: { name: 'PC', short: { zh: 'PC 光盘版', en: 'PC disc' }, ...DVD, shell: DARK, strip: ['top', 11, '#e8e8ea', '#111013', 'PC DVD-ROM'], spine: ['#e8e8ea', '#111013'], manual: true },
  // Films and anime
  bluray: { name: { zh: '蓝光', en: 'Blu-ray' }, ...FILM, shell: '#1f86d8', strip: ['top', 13, '#1f86d8', '#fff', 'BLU-RAY'], spine: ['#111013', '#fff'] },
  uhd: { name: '4K UHD', ...FILM, print: undefined, manual: true, shell: DARK, strip: ['top', 13, '#1c1b1f', '#e7c873', '4K ULTRA HD'], spine: ['#111013', '#e7c873'] },
  dvd: { name: 'DVD', ...DVD, shell: DARK, spine: ['#111013', '#fff'], manual: true },
  // Music
  cd: { name: 'CD', ...JEWEL, spine: ['#f4f4f2', '#111013'] },
  vinyl: { name: { zh: '黑胶唱片', en: 'Vinyl' }, kind: 'sleeve', square: true, size: [315, 315, 5], shell: '#eceae4', art: [0, 0, 0, 0], spine: ['#eceae4', '#111013'], media: 'record', shelf: 0.55 },
  cassette: { name: { zh: '磁带', en: 'Cassette' }, kind: 'tape', size: [69, 109, 17], shell: CLEAR, art: [2, 2, 2, 2], spine: ['#f4f4f2', '#111013'], media: 'tape' },
  // Bought without a box
  steam: { name: 'Steam', ...DIGITAL },
  epic: { name: 'Epic Games Store', short: 'Epic', ...DIGITAL },
  dmm: { name: 'DMM GAMES', ...DIGITAL },
  dlsite: { name: 'DLsite', ...DIGITAL },
  digital: { name: { zh: '数字版', en: 'Digital' }, ...DIGITAL },
};
