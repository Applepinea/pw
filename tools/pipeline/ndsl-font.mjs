// Usage: node tools/pipeline/ndsl-font.mjs
// Cuts the display fonts of the DS and its page (all OFL-1.1) down to the characters they use, so the letters look the
// same on every system. Run again after changing library.json or the texts; a missing character falls back to the
// system's font.
//   PW Cut A  ZCOOL QingKe HuangYou: narrow and fat. Titles, menus, and one of the cut-out letters
//   PW Cut T  the same font for what else the names in library.json need; only the page loads it
//   PW Cut B  ZCOOL KuaiLe: drawn by hand. Its Latin letters are too thin; the system's serif takes their place
//   PW Cut C  Noto Sans SC Black, and Dela Gothic One for Latin letters
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import subsetFont from 'subset-font';
import { NAMES, PALETTE_NAMES, unitOf } from '../../src/devices/ndsl-style.js';
import { FORMATS } from '../../src/content/ndsl/formats.js';
import TEXT from '../../src/content/ndsl/text.js';

const uniq = (s) => [...new Set(s)].sort().join('');
const ascii = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('');
const names = [...NAMES.zh, ...NAMES.en, ...PALETTE_NAMES.zh, ...PALETTE_NAMES.en].join('');
const units = [0, 1, 2, 3].map((i) => unitOf('zh', i, 1)).join('');
const library = Object.values(JSON.parse(readFileSync('src/content/ndsl/library.json', 'utf8'))).flat();
const titles = JSON.stringify(library.map(({ title }) => title));
const han = (s) => s.replace(/[^\u2e80-\uffef]/g, '');
const all = uniq(`${ascii}·—…“”、，。！？：${names}${units}我的收藏${JSON.stringify(TEXT)}${JSON.stringify(Object.values(FORMATS).map((f) => [f.name, f.short]))}`);
const rest = uniq(titles).replace(/[^\u2e80-\uffef]/g, '').split('').filter((ch) => !all.includes(ch)).join('');

const few = uniq(`${names}${units}${TEXT.zh.empty}`);
const FONTS = [
  ['cut-a', 'zcool-qingke-huangyou', 'chinese-simplified-400-normal', han(all)],
  ['cut-t', 'zcool-qingke-huangyou', 'chinese-simplified-400-normal', rest || '一'],
  ['cut-a-latin', 'zcool-qingke-huangyou', 'latin-400-normal', ascii],
  ['cut-b', 'zcool-kuaile', 'chinese-simplified-400-normal', han(few)],
  ['cut-c', 'noto-sans-sc', 'chinese-simplified-900-normal', han(few)],
  ['cut-c-latin', 'dela-gothic-one', 'latin-400-normal', ascii],
];
const notes = [];
for (const [out, name, file, chars] of FONTS) {
  const pkg = dirname(fileURLToPath(import.meta.resolve(`@fontsource/${name}/package.json`)));
  const made = await subsetFont(readFileSync(`${pkg}/files/${name}-${file}.woff2`), chars, { targetFormat: 'woff2' });
  writeFileSync(`src/fonts/${out}.woff2`, made);
  notes.push(`${out}.woff2\n\n${readFileSync(`${pkg}/LICENSE`, 'utf8').replaceAll('\r\n', '\n').trim()}\n`);
  console.log(`src/fonts/${out}.woff2: ${[...chars].length} characters, ${(made.length / 1024).toFixed(1)} KB`);
}
writeFileSync('public/fonts/LICENSE-cut.txt', notes.join(`\n${'-'.repeat(80)}\n\n`));
