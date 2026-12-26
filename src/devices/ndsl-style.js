/**
 * The look of the library, shared by the DS's two screens (ndsl-screens.js) and by its page (content/ndsl/).
 * All colours are here and nowhere else: the page gets them as CSS variables (--pink, --blue, ...).
 */
export const COLOR = {
  pink: '#fb7299', // upper screen and shelf
  blue: '#00aeec', // lower screen and an opened item
  rose: '#e85582', // patterns on pink
  deep: '#0092cf', // patterns on blue
  ink: '#130c15',
  paper: '#fff',
};

/** In the order of the lower screen: two above, two below. */
export const CATEGORIES = ['anime', 'films', 'games', 'music'];
export const NAMES = {
  zh: ['动漫', '电影', '游戏', '音乐'],
  en: ['ANIME', 'FILMS', 'GAMES', 'MUSIC'],
};
/** After the number of items */
export const unitOf = (lang, index, n) => (lang === 'zh' ? '部部款张'[index] : ['title', 'film', 'game', 'album'][index] + (n === 1 ? '' : 's'));

/**
 * Heavy and narrow, from what each system has. Latin letters must be asked for at weight 400: these fonts have only
 * the one weight, and browsers would smear them to fake a bolder one. Chinese gets an outline of its own colour instead.
 */
export const FAT = 'Impact, HelveticaNeue-CondensedBlack, "PingFang SC", "Microsoft YaHei", sans-serif';
export const SERIF = 'Georgia, "Songti SC", SimSun, serif';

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
 * Letters as if cut from magazines: box colour, letter colour, serif, size, tilt in degrees, shift down.
 * @type {[string | null, string, boolean, number, number, number][]}
 */
const LOOKS = [
  [COLOR.paper, COLOR.ink, false, 1.06, -6, -0.02],
  [COLOR.blue, COLOR.ink, false, 0.92, 5, 0.05],
  [null, COLOR.paper, false, 1.1, -3, -0.04],
  [COLOR.pink, COLOR.ink, true, 0.92, 7, 0.03],
  [COLOR.paper, COLOR.ink, true, 0.98, -4, 0],
];
/** Every word begins with another look, but always has the same one. */
export function cut(word, from = 0) {
  return [...word].map((ch, i) => {
    const [box, ink, serif, size, turn, down] = LOOKS[(i + from) % LOOKS.length];
    return { ch, box, ink, serif, size, turn, down };
  });
}
