// Renders the push-in of one device as pictures, for the comparison in src/ui/bench.js.
//   node tools/bench/render-sequence.mjs hasselblad 40
import { createServer } from 'vite';
import { chromium } from 'playwright';
import sharp from 'sharp';
import { writeFile } from 'node:fs/promises';

const [id = 'hasselblad', count = '40'] = process.argv.slice(2);
const n = Number(count);
const server = await createServer({
  server: { port: 5301, hmr: false, watch: null },
  logLevel: 'error',
  plugins: [{ name: 'h', transform: (code, file) => (file.endsWith('/src/main.js') ? `${code}\nwindow.__pw = { app, bus, rendererCtx };` : undefined) }],
});
await server.listen();
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 440, height: 836 }, deviceScaleFactor: 3 });
await page.goto('http://localhost:5301/');
await page.waitForTimeout(4000);
await page.locator(`#nav button[data-device=${id}]`).click();
await page.waitForTimeout(2000);
await page.addStyleTag({ content: '#nav, #screen-layer { display: none !important }' });
const sizes = { full: 0, half: 0 };
for (let i = 0; i < n; i++) {
  await page.evaluate((p) => window.__pw.bus.emit('enter:progress', { p }), (i / (n - 1)) * 0.9);
  await page.waitForTimeout(50);
  const png = await page.screenshot();
  sizes.full += (await sharp(png).webp({ quality: 80 }).toBuffer()).length;
  const half = await sharp(png).resize(660).webp({ quality: 80 }).toBuffer();
  sizes.half += half.length;
  await writeFile(`public/bench/${id}-${String(i).padStart(2, '0')}.webp`, half);
}
console.log(`${n} frames: ${(sizes.half / 1e6).toFixed(2)} MB at 660 px, ${(sizes.full / 1e6).toFixed(2)} MB at 1320 px`);
await browser.close();
process.exit(0);
