// Usage: node tools/pipeline/f1-font.mjs
// Cuts Titillium Web (OFL-1.1) down to the letters, digits and signs the F1 page can need, in the three weights it uses.
// Chinese stays in the system's own light face.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import subsetFont from 'subset-font';

const pkg = dirname(fileURLToPath(import.meta.resolve('@fontsource/titillium-web/package.json')));
const ascii = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('');
const chars = `${ascii}\u00a0·–—…‘’“”©×éèüöäñ`;
for (const weight of [200, 300, 400]) {
  const font = readFileSync(`${pkg}/files/titillium-web-latin-${weight}-normal.woff2`);
  const out = await subsetFont(font, chars, { targetFormat: 'woff2' });
  writeFileSync(`public/fonts/titillium-${weight}.woff2`, out);
  console.log(`public/fonts/titillium-${weight}.woff2: ${(out.length / 1024).toFixed(1)} KB`);
}
writeFileSync('public/fonts/LICENSE-titillium.txt', readFileSync(`${pkg}/LICENSE`, 'utf8').replaceAll('\r\n', '\n'));
