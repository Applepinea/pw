/**
 * The look of the library, shared by the DS's two screens (ndsl-screens.js) and by its page (content/ndsl/), which gets
 * the colours as CSS variables (--pink, --blue, ...) and has a style sheet for the rest of each palette (palette-1.css).
 *   pink: upper screen and shelf   rose: patterns on it   blue: lower screen and an opened item   deep: patterns on that
 *   neon: in small doses: what is chosen, tape, numbers   mark: behind what is chosen on blue   label: tape on the title card
 *   looks: box and ink of the cut-out letters   wipe, sheet: inks that pour over the window, to another category and to an item
 */
const PALETTES = {
  1: { // Splatoon 3
    color: { pink: '#6a45ff', blue: '#eaff3d', rose: '#9a50ff', deep: '#c4f02a', neon: '#eaff3d', mark: '#6a45ff', label: '#ffffff', ink: '#0d0d0d', paper: '#ffffff' },
    looks: [['#ffffff', '#0d0d0d'], ['#6a45ff', '#ffffff'], [null, '#ffffff'], ['#eaff3d', '#0d0d0d'], ['#6a45ff', '#ffffff']],
    wipe: ['#eaff3d', '#6a45ff', '#0d0d0d'],
    sheet: ['#0d0d0d', '#9a50ff', '#eaff3d'],
  },
  2: { // Bocchi the Rock!
    color: { pink: '#f9a9bc', blue: '#fabe03', rose: '#f2829f', deep: '#ffd95a', neon: '#ff6496', mark: '#ff6496', label: '#ff6496', ink: '#17161a', paper: '#ffffeb' },
    looks: [['#ff6496', '#17161a'], ['#fabe03', '#17161a'], [null, '#ffffeb'], ['#0f78c8', '#ffffeb'], ['#e60046', '#ffffeb']],
    wipe: ['#e60046', '#0f78c8', '#fabe03'],
    sheet: ['#e60046', '#0f78c8', '#fabe03'],
  },
};
export const PALETTE_NAMES = { zh: ['配色一', '配色二'], en: ['COLOR 1', 'COLOR 2'] };
/** Upper and lower screen of a palette, to show it on its button */
export const swatch = (i) => [PALETTES[i + 1].color.pink, PALETTES[i + 1].color.blue];

/** The palette in use. Always read from here when drawing: it changes. */
export const STYLE = { id: '1', ...PALETTES[1] };
export function usePalette(id) {
  Object.assign(STYLE, { id }, PALETTES[id]);
  document.documentElement.dataset.palette = id;
}

/** In the order of the lower screen: two above, two below. */
export const CATEGORIES = ['anime', 'films', 'games', 'music'];
export const NAMES = {
  zh: ['动漫', '电影', '游戏', '音乐'],
  en: ['ANIME', 'FILMS', 'GAMES', 'MUSIC'],
};
/** After the number of items */
export const unitOf = (lang, index, n) => (lang === 'zh' ? '部部款张'[index] : ['title', 'film', 'game', 'album'][index] + (n === 1 ? '' : 's'));

/**
 * The three hands of the cut-out letters. They come with the site (tools/pipeline/ndsl-font.mjs), so they are as heavy
 * on every system without being smeared or outlined. The first one is for all other titles, too.
 */
const REST = '"PingFang SC", "Microsoft YaHei", sans-serif';
export const FACES = [
  `"PW Cut A", Impact, HelveticaNeue-CondensedBlack, ${REST}`,
  `"PW Cut B", Georgia, "Songti SC", ${REST}`,
  `"PW Cut C", Impact, HelveticaNeue-CondensedBlack, ${REST}`,
];
export const FAT = FACES[0];

/** Emblems on a field of 100 x 100, filled with the even-odd rule. */
export const EMBLEM = [
  // an eye with a star in it
  'M3 45C18 22 38 12 58 14 76 16 90 27 98 44L85 46C72 31 40 28 21 45L13 48ZM31 44C44 35 66 35 79 45 82 66 70 86 54 86 38 86 28 64 31 44ZM57 41L61 51 72 51 63 58 67 69 57 62 47 69 51 58 42 51 53 51Z',
  // a clapperboard
  'M8 30L84 8 89 24 13 46ZM24 27L33 38 44 35 35 24ZM48 20L57 31 68 28 59 17ZM12 48H92V92H12ZM22 66V73H76V66Z',
  // a pad
  'M27 26H73C89 26 98 48 98 68 98 86 82 88 74 76L68 68H32L26 76C18 88 2 86 2 68 2 48 11 26 27 26ZM26 36V43H19V51H26V58H34V51H41V43H34V36ZM70 35A6 6 0 1 0 71 35ZM81 45A6 6 0 1 0 82 45Z',
  // two notes
  'M34 14L90 4V70A14 12 0 1 1 78 59V30L46 36V82A14 12 0 1 1 34 71Z',
];

/**
 * Letters as if cut from magazines: face, size, tilt in degrees, shift down. Their colours are the palette's `looks`.
 * @type {[number, number, number, number][]}
 */
const HANDS = [
  [0, 1.06, -6, -0.02],
  [2, 0.9, 5, 0.05],
  [1, 1.1, -3, -0.04],
  [0, 0.96, 7, 0.03],
  [2, 0.92, -4, 0],
];
/** Every word begins with another look, but always has the same one. */
export function cut(word, from = 0) {
  return [...word].map((ch, i) => {
    const look = (i + from) % HANDS.length;
    const [[box, ink], [face, size, turn, down]] = [STYLE.looks[look], HANDS[look]];
    return { ch, look, box, ink, face, size, turn, down };
  });
}
