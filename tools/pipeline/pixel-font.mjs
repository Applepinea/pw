// Usage: node tools/pipeline/pixel-font.mjs
// Cuts Fusion Pixel 12px (OFL-1.1) down to the characters the iPod screen and its page use.
// Run again after changing their text; a character that is missing falls back to the system font.
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import subsetFont from 'subset-font';

const pkg = 'node_modules/@fontsource/fusion-pixel-12px-proportional-sc';
const used = ['src/i18n/zh.js', 'src/i18n/en.js', 'src/devices/ipod.js', 'src/devices/ipod-lcd.js', 'src/content/ipod/text.js', 'src/content/ipod/credits.js', 'src/config.js']
  .map((f) => readFileSync(f, 'utf8')).join('');
const ascii = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('');
const chars = [...new Set(`${ascii}${used}‹›▶◀▲▼·—…，。：；！？（）《》“”`)].join('');
const font = readFileSync(`${pkg}/files/fusion-pixel-12px-proportional-sc-latin-400-normal.woff2`);
const out = await subsetFont(font, chars, { targetFormat: 'woff2' });
writeFileSync('public/fonts/pixel.woff2', out);
copyFileSync(`${pkg}/LICENSE`, 'public/fonts/LICENSE.txt');
console.log(`public/fonts/pixel.woff2: ${chars.length} characters, ${(out.length / 1024).toFixed(1)} KB`);
